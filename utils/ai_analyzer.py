import os
import json
import logging
import google.generativeai as genai
from google.api_core.exceptions import GoogleAPIError

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize Gemini
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if not GEMINI_API_KEY:
    logger.warning("GEMINI_API_KEY environment variable is not set. API calls will fail.")
else:
    genai.configure(api_key=GEMINI_API_KEY)


def analyze_resume_with_gemini(resume_text: str, job_description: str) -> dict:
    """
    Analyze resume against job description using Gemini AI.
    Returns a structured JSON response.
    """

    if not GEMINI_API_KEY:
        return {
            "error": "Gemini API Key is missing. Please configure it in your .env file."
        }

    resume_text = resume_text.strip()
    job_description = job_description.strip()

    prompt = f"""
You are an expert ATS Resume Analyzer.

Compare the resume with the job description and return ONLY valid JSON.

JSON format:

{{
  "ats_score": 85,
  "summary": "Short summary",
  "matched_skills": [],
  "missing_skills": [],
  "strengths": [],
  "weaknesses": [],
  "suggestions": [],
  "recommendation": "Strong Buy"
}}

JOB DESCRIPTION:
{job_description}

RESUME:
{resume_text}
"""

    try:

        model = genai.GenerativeModel("gemini-2.5-flash")

        response = model.generate_content(
            prompt,
            generation_config={
                "response_mime_type": "application/json"
            }
        )

        if not response.text:
            raise Exception("Empty response received from Gemini.")

        analysis_data = json.loads(response.text)

        defaults = {
            "ats_score": 0,
            "summary": "",
            "matched_skills": [],
            "missing_skills": [],
            "strengths": [],
            "weaknesses": [],
            "suggestions": [],
            "recommendation": "Not Available"
        }

        for key, value in defaults.items():
            if key not in analysis_data:
                analysis_data[key] = value

        return analysis_data

    except GoogleAPIError as e:
        logger.error(f"Google API Error: {e}")
        return {
            "error": str(e)
        }

    except json.JSONDecodeError:
        return {
            "error": "Invalid JSON returned from Gemini."
        }

    except Exception as e:
        logger.error(str(e))
        return {
            "error": str(e)
        }