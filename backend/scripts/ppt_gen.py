import json
import os
import re
import sys
import tempfile
import time

try:
    import pymupdf as fitz
except ImportError:
    import fitz  # PyMuPDF
from dotenv import load_dotenv
from google import genai
from google.genai.errors import ClientError, ServerError
from PIL import Image
from pptx import Presentation
from pptx.util import Pt

load_dotenv()


def _get_client() -> genai.Client:
    api_key = os.environ.get("GOOGLE_API_KEY") or os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise EnvironmentError("GOOGLE_API_KEY or GEMINI_API_KEY not found in environment variables.")
    return genai.Client(api_key=api_key)


def _gen_with_retry(client: genai.Client, model: str, contents: str, max_retries: int = 5) -> str:
    models_to_try = [model] + (["gemini-2.5-flash"] if model != "gemini-2.5-flash" else [])
    last_err = None
    for current_model in models_to_try:
        for attempt in range(max_retries):
            try:
                response = client.models.generate_content(model=current_model, contents=contents)
                return (response.text or "").strip()
            except (ClientError, ServerError) as e:
                last_err = e
                msg = str(e)
                if ("RESOURCE_EXHAUSTED" in msg or "UNAVAILABLE" in msg or "503" in msg or "429" in msg) and attempt < max_retries - 1:
                    wait_seconds = min(5 * (2 ** attempt), 30)
                    print(f"Transient API error ({current_model}), waiting {wait_seconds}s before retry...")
                    time.sleep(wait_seconds)
                else:
                    break
    if last_err:
        raise last_err
    return ""


def _parse_json_response(raw_text: str, fallback):
    cleaned = raw_text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.IGNORECASE | re.MULTILINE).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"(\[.*\]|\{.*\})", cleaned, flags=re.DOTALL)
        if match:
            try:
                return json.loads(match.group(1))
            except json.JSONDecodeError:
                pass
    print("Warning: Could not parse JSON response from model, using fallback.")
    return fallback


def make_ppt_from_data(template_path: str, final_ppt_json_path: str, images_dir: str, output_pptx_path: str) -> None:
    pre = Presentation(template_path)
    with open(final_ppt_json_path, "r", encoding="utf-8") as f:
        slides_data = json.load(f)

    if not isinstance(slides_data, list) or not slides_data:
        raise ValueError("Generated slide data is empty or invalid.")

    num_layouts = len(pre.slide_layouts)

    for idx, slide_data in enumerate(slides_data):
        if not isinstance(slide_data, dict):
            continue

        raw_layout = slide_data.get("layout_index", 0 if idx == 0 else 1)
        try:
            layout_index = int(raw_layout)
        except (TypeError, ValueError):
            layout_index = 0 if idx == 0 else 1
        if layout_index < 0 or layout_index >= num_layouts:
            layout_index = 0 if idx == 0 else min(1, num_layouts - 1)

        placeholders = slide_data.get("placeholders") or slide_data.get("placeholder") or {}
        if not isinstance(placeholders, dict):
            placeholders = {}

        slide_layout = pre.slide_layouts[layout_index]
        slide = pre.slides.add_slide(slide_layout)

        slide_title = slide_data.get("slide_title") or slide_data.get("title") or ""
        bullets = slide_data.get("bullet_points") or []
        image_rel = slide_data.get("image_path") or slide_data.get("image")

        if "title" in placeholders and placeholders["title"] is not None:
            try:
                title_shape = slide.placeholders[int(placeholders["title"])]
                title_shape.text = str(slide_title)
                for paragraph in title_shape.text_frame.paragraphs:
                    for run in paragraph.runs:
                        run.font.size = Pt(32 if idx == 0 else 30)
                        if idx > 0:
                            run.font.bold = True
            except (KeyError, IndexError, ValueError, TypeError):
                print(f"Title placeholder not found for slide {idx + 1}")

        if "content" in placeholders and placeholders["content"] is not None:
            try:
                content_shape = slide.placeholders[int(placeholders["content"])]
                content_shape.text_frame.text = ""
                for bullet in bullets:
                    clean_bullet = str(bullet).replace("**", "").strip()
                    if not clean_bullet:
                        continue
                    p = content_shape.text_frame.add_paragraph()
                    p.text = clean_bullet
                    p.level = 0
                    for run in p.runs:
                        run.font.size = Pt(14)
                        run.font.bold = True
            except (KeyError, IndexError, ValueError, TypeError):
                print(f"Content placeholder not found for slide {idx + 1}")

        if (
            "image" in placeholders
            and placeholders["image"] is not None
            and image_rel
            and str(image_rel).lower() != "null"
        ):
            try:
                ph = slide.placeholders[int(placeholders["image"])]
                img_path = os.path.join(images_dir, os.path.basename(str(image_rel)))
                if os.path.exists(img_path):
                    ph_left, ph_top, ph_width, ph_height = ph.left, ph.top, ph.width, ph.height
                    with Image.open(img_path) as im:
                        img_width, img_height = im.size
                    img_ratio = img_width / img_height
                    ph_ratio = ph_width / ph_height
                    if img_ratio > ph_ratio:
                        new_width = ph_width
                        new_height = ph_width / img_ratio
                    else:
                        new_height = ph_height
                        new_width = ph_height * img_ratio
                    left = ph_left + (ph_width - new_width) // 2
                    top = ph_top + (ph_height - new_height) // 2
                    slide.shapes.add_picture(img_path, left, top, width=new_width, height=new_height)
            except Exception as e:
                print(f"Image not inserted on slide '{slide_title}': {e}")

    os.makedirs(os.path.dirname(output_pptx_path) or ".", exist_ok=True)
    pre.save(output_pptx_path)
    print(f"Final PPT Generated: {output_pptx_path}")


def group_image_bboxes(image_bboxes, y_tol=80, x_gap_tol=100):
    image_bboxes.sort(key=lambda b: (round(b.y0), b.x0))
    groups = []
    current_group = []

    for bbox in image_bboxes:
        if not current_group:
            current_group.append(bbox)
            continue

        last_bbox = current_group[-1]
        same_row = abs(bbox.y0 - last_bbox.y0) < y_tol
        horizontal_gap = bbox.x0 - last_bbox.x1
        close_enough = horizontal_gap < x_gap_tol

        if same_row and close_enough:
            current_group.append(bbox)
        else:
            groups.append(current_group)
            current_group = [bbox]

    if current_group:
        groups.append(current_group)

    return groups


def extract_combined_images_with_captions(file_path: str, images_dir: str, json_path: str) -> None:
    pdf_file = fitz.open(file_path)
    os.makedirs(images_dir, exist_ok=True)
    image_caption_map = {}
    image_id = 1

    for page_index in range(len(pdf_file)):
        page = pdf_file.load_page(page_index)
        image_list = page.get_images(full=True)

        bboxes = []
        for img in image_list:
            image_name = img[7]
            try:
                bbox = page.get_image_bbox(image_name)
                bboxes.append(bbox)
            except Exception:
                continue

        groups = group_image_bboxes(bboxes)

        for group in groups:
            merged_bbox = fitz.Rect(
                min(b.x0 for b in group),
                min(b.y0 for b in group),
                max(b.x1 for b in group),
                max(b.y1 for b in group),
            )

            zoom = 3
            mat = fitz.Matrix(zoom, zoom)
            pix = page.get_pixmap(matrix=mat, clip=merged_bbox)

            image_filename = f"image{image_id}.png"
            image_path = os.path.join(images_dir, image_filename)
            pix.save(image_path)

            caption_area = fitz.Rect(
                merged_bbox.x0 - 300,
                merged_bbox.y1,
                merged_bbox.x1 + 300,
                merged_bbox.y1 + 400,
            )
            caption_text = page.get_textbox(caption_area).strip()

            figure_match = re.search(
                r"(?:Figure|Fig\.)\s?\d+\s?:\s?.+",
                caption_text,
                re.IGNORECASE,
            )

            figure_caption = (
                figure_match.group(0).strip()
                if figure_match
                else "No Figure caption found"
            )

            image_caption_map[image_filename] = figure_caption
            image_id += 1

    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(image_caption_map, f, indent=2, ensure_ascii=False)


def main() -> None:
    if len(sys.argv) < 5:
        print("Usage: python ppt_gen.py <pdf_path> <output_pptx_path> <template_number> <length>")
        sys.exit(1)

    pdf_path = sys.argv[1]
    output_pptx_path = sys.argv[2]
    template_number = sys.argv[3]
    length_of_ppt = sys.argv[4]

    template_path = os.path.join(os.path.dirname(__file__), "templates", f"{template_number}.pptx")
    if not os.path.exists(template_path):
        raise FileNotFoundError(f"Presentation template {template_number}.pptx not found.")

    client = _get_client()

    with tempfile.TemporaryDirectory(prefix="ppt_gen_") as work_dir:
        images_dir = os.path.join(work_dir, "images")
        raw_captions_json = os.path.join(images_dir, "image_captions.json")
        clean_captions_json = os.path.join(work_dir, "image_captions.json")
        ppt_data_json = os.path.join(work_dir, "ppt_data.json")
        final_ppt_data_json = os.path.join(work_dir, "final_ppt_data.json")

        # Phase 1: Text Extraction
        with fitz.open(pdf_path) as doc:
            text = "\n".join(page.get_text() for page in doc).strip()
        if not text:
            raise ValueError("No readable text could be extracted from the PDF.")
        print("Phase-1: Text Extraction completed")

        # Phase 2: Structuring
        type_pdf = "Research Paper"
        system_prompt_1 = f"""
You are a smart document structuring assistant. Your task is to take the complete extracted text from a PDF file and preprocess it in a way that it becomes well-organized, logically grouped, and ready for PowerPoint slide generation in the next phase.

Here are the inputs:
-----------------------------------
TYPE OF PDF: {type_pdf}
TARGET PPT LENGTH: {length_of_ppt} (short = 5-6 slides, medium = 7-8 slides, long = 10-12 slides)

FULL RAW TEXT EXTRACTED FROM PDF:
{text}
-----------------------------------

Your goals:
1. Understand and analyze the structure of the document based on its type.
2. Group the content into structured labeled sections using headers like `## Section: Introduction`, `## Section: Results`, etc.
3. Adjust the depth and number of sections based on the requested presentation length:
   - If short, limit to 5-6 major sections with concise, focused content.
   - If medium, allow 7-8 moderately detailed sections.
   - If long, include 10-12+ granular sections and sub-sections.
4. Clean up repetitions or OCR errors, merge fragmented lines, retain formulas and figure captions (`[Figure Caption: ...]`).
5. Do NOT generate slides yet. Return a well-organized, clean, structured text document.
"""
        pre_process_text = _gen_with_retry(client, "gemini-2.5-flash", system_prompt_1)
        print("Phase-2: Text Processing completed")

        # Phase 3: Extract images & raw captions
        extract_combined_images_with_captions(pdf_path, images_dir, raw_captions_json)
        print("Phase-3: Images extracted")

        # Phase 4: Extract full figure captions from text
        system_prompt_2 = f"""
You are a figure caption extractor for research papers.
Extract every figure caption that starts with "Figure X:" or "Fig. X:" from the text below.
If a caption spans multiple lines, combine all lines belonging to it.
Do not modify or summarize captions.

INPUT TEXT:
{pre_process_text}

Format:
Figure 1
Full caption text...
"""
        figure_captions = _gen_with_retry(client, "gemini-2.5-flash", system_prompt_2)
        print("Phase-4: Figure captions extracted")

        # Phase 5: Match images to full captions
        with open(raw_captions_json, "r", encoding="utf-8") as f:
            figure_captions_data = json.load(f)

        system_prompt_3 = f"""
You are a smart assistant helping to clean and complete image captions for a research paper presentation.

Partial image captions (dictionary):
{figure_captions_data}

Full figure captions (list):
{figure_captions}

Instructions:
- Match each entry in `image_captions` to a full caption from `figure_captions`.
- Exclude entries where the original value is "No Figure caption found" or no confident match exists.
- Return ONLY a valid JSON object mapping image filename to exact full caption string. No markdown fences.
"""
        image_captions_text = _gen_with_retry(client, "gemini-2.5-flash", system_prompt_3)
        image_caption_dict = _parse_json_response(image_captions_text, {})
        if not isinstance(image_caption_dict, dict):
            image_caption_dict = {}

        with open(clean_captions_json, "w", encoding="utf-8") as f:
            json.dump(image_caption_dict, f, indent=4, ensure_ascii=False)
        print("Phase-5: Figure captions matched")

        # Phase 6: Generate slide content JSON
        system_prompt_4 = f"""
You are a research assistant and PowerPoint slide designer. Generate a structured JSON array representing a presentation for this research paper.

1. preprocess_text:
{pre_process_text}

2. image_caption_dict (use only when contextually meaningful):
{image_caption_dict}

Return ONLY a valid JSON array where each element has:
{{
  "slide_title": "Introduction",
  "content_type": "bullet_points",
  "bullet_points": [
    "Concise bullet point"
  ],
  "image_path": null
}}
No markdown fences or extra text.
"""
        ppt_json_text = _gen_with_retry(client, "gemini-2.5-flash", system_prompt_4)
        ppt_json_list = _parse_json_response(ppt_json_text, [])
        if not isinstance(ppt_json_list, list) or not ppt_json_list:
            raise ValueError("Failed to generate slide content JSON.")

        with open(ppt_data_json, "w", encoding="utf-8") as f:
            json.dump(ppt_json_list, f, indent=4, ensure_ascii=False)
        print("Phase-6: PPT data generated")

        # Phase 7: Map slides to template layouts
        pre = Presentation(template_path)
        ppt_template_layout_info = ""
        for i, layout in enumerate(pre.slide_layouts):
            ppt_template_layout_info += f"Layout {i} Name: {layout.name}\n"
            for j, placeholder in enumerate(layout.placeholders):
                ppt_template_layout_info += (
                    f"Placeholder {j} - idx: {placeholder.placeholder_format.idx}, "
                    f"type: {placeholder.placeholder_format.type}\n"
                )

        system_prompt_5 = f"""
Map each slide in slide_data to a suitable layout from layout_info.

1. slide_data:
{json.dumps(ppt_json_list, ensure_ascii=False)}

2. layout_info:
{ppt_template_layout_info}

Rules:
- Keep each slide's "slide_title", "bullet_points", and "image_path" intact.
- Add "layout_index" (integer) and "placeholders" (object with keys "title", "content", and optionally "image" using exact placeholder_format.idx integers from layout_info).
- Return ONLY a valid JSON array. No markdown fences or extra text.
"""
        final_ppt_text = _gen_with_retry(client, "gemini-2.5-flash", system_prompt_5)
        final_ppt_list = _parse_json_response(final_ppt_text, ppt_json_list)
        if not isinstance(final_ppt_list, list) or not final_ppt_list:
            final_ppt_list = ppt_json_list

        with open(final_ppt_data_json, "w", encoding="utf-8") as f:
            json.dump(final_ppt_list, f, indent=4, ensure_ascii=False)
        print("Phase-7: Final presentation JSON generated")

        make_ppt_from_data(template_path, final_ppt_data_json, images_dir, output_pptx_path)


if __name__ == "__main__":
    main()
