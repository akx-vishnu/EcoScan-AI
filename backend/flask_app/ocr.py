import io
import os

import pytesseract
from PIL import Image, ImageOps

WINDOWS_DEFAULT = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
tesseract_path = os.getenv('TESSERACT_CMD') or (WINDOWS_DEFAULT if os.path.exists(WINDOWS_DEFAULT) else None)
if tesseract_path:
    pytesseract.pytesseract.tesseract_cmd = tesseract_path

MAX_PIXELS = 40_000_000
MIN_READABLE_CHARS = 20


class OCRError(Exception):
    """Message is safe to show to the user."""


def load_image(data):
    try:
        image = Image.open(io.BytesIO(data))
        if image.width * image.height > MAX_PIXELS:
            raise OCRError('Image resolution is too large.')
        image = ImageOps.exif_transpose(image).convert('RGB')
    except OCRError:
        raise
    except Exception:
        raise OCRError('That file is not a readable image.')
    image.thumbnail((2000, 2000))
    return image


def extract_text(image):
    gray = ImageOps.grayscale(image)
    longest = max(gray.size)
    if longest < 1500:
        scale = 1500 / longest
        gray = gray.resize((round(gray.width * scale), round(gray.height * scale)), Image.LANCZOS)
    gray = ImageOps.autocontrast(gray, cutoff=1)
    try:
        text = pytesseract.image_to_string(gray, timeout=90).strip()
    except Exception as error:
        raise OCRError('Text recognition failed. Please try again.') from error
    if sum(c.isalnum() for c in text) < MIN_READABLE_CHARS:
        raise OCRError('Could not read the label. Use a sharper, well-lit photo of the ingredients list.')
    return text[:6000]


def make_thumbnail(image):
    thumb = image.copy()
    thumb.thumbnail((400, 400))
    buffer = io.BytesIO()
    thumb.save(buffer, 'JPEG', quality=75)
    return buffer.getvalue()
