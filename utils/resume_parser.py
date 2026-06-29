import re
import logging
import pdfplumber

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def clean_extracted_text(text: str) -> str:
    """
    Cleans extracted PDF text by removing excessive whitespaces, 
    unusual characters, and redundant empty lines.
    
    Args:
        text (str): Raw text extracted from the PDF.
        
    Returns:
        str: Cleaned and normalized text.
    """
    if not text:
        return ""
    
    # Replace non-breaking spaces and specific control characters
    text = text.replace('\xa0', ' ').replace('\u200b', '')
    
    # Normalize multiple whitespaces and tabs to single spaces
    text = re.sub(r'[ \t]+', ' ', text)
    
    # Reduce consecutive newlines to maximum of two (keep paragraphs intact)
    text = re.sub(r'\n\s*\n', '\n\n', text)
    
    # Strip leading/trailing whitespaces from each line
    lines = [line.strip() for line in text.splitlines()]
    
    # Reassemble cleaned lines
    return "\n".join(lines).strip()

def extract_text_from_pdf(file_path: str) -> str:
    """
    Extracts text content from a local PDF file path using pdfplumber.
    
    Args:
        file_path (str): The local system path to the PDF file.
        
    Returns:
        str: Extracted and cleaned text from the document.
        
    Raises:
        FileNotFoundError: If the specified file does not exist.
        ValueError: If the document is corrupted or contains no readable pages.
    """
    extracted_pages = []
    
    try:
        with pdfplumber.open(file_path) as pdf:
            if not pdf.pages:
                raise ValueError("The PDF document contains no pages.")
                
            for index, page in enumerate(pdf.pages):
                page_text = page.extract_text()
                if page_text:
                    extracted_pages.append(page_text)
                else:
                    logger.warning(f"Could not extract text from page {index + 1} of {file_path}. Page may be scanned or empty.")
                    
    except FileNotFoundError as fnf_error:
        logger.error(f"File not found: {file_path}")
        raise fnf_error
    except Exception as e:
        logger.error(f"Failed to parse PDF at {file_path}. Error: {str(e)}")
        raise ValueError(f"Corrupted or invalid PDF file format: {str(e)}") from e

    # Combine text from all pages
    raw_text = "\n".join(extracted_pages)
    
    # Clean and return text
    cleaned_text = clean_extracted_text(raw_text)
    
    return cleaned_text