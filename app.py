import os
from flask import Flask, render_template, request, jsonify
from werkzeug.utils import secure_filename
from dotenv import load_dotenv

from utils.resume_parser import extract_text_from_pdf
from utils.ai_analyzer import analyze_resume_with_gemini

# Load environment variables
load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "fallback-secret-key-12345")

# Configuration
UPLOAD_FOLDER = os.path.join(os.getcwd(), 'temp_uploads')
ALLOWED_EXTENSIONS = {'pdf'}
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB Limit

# Ensure upload folder exists
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/analyze', methods=['POST'])
def analyze():
    # Check if file is present
    if 'resume' not in request.files:
        return jsonify({"error": "No resume file uploaded"}), 400
    
    file = request.files['resume']
    job_description = request.form.get('job_description', '').strip()

    if file.filename == '':
        return jsonify({"error": "No file selected"}), 400

    if not job_description:
        return jsonify({"error": "Job description is required"}), 400

    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        
        try:
            # Save the file temporarily
            file.save(filepath)

            # 1. Parse PDF
            extracted_text = extract_text_from_pdf(filepath)
            if not extracted_text.strip():
                return jsonify({"error": "Could not extract text from the PDF. It might be scanned or empty."}), 400

            # 2. Analyze using Gemini API
            analysis_result = analyze_resume_with_gemini(extracted_text, job_description)

            # Clean up uploaded file
            if os.path.exists(filepath):
                os.remove(filepath)

            return jsonify(analysis_result)

        except Exception as e:
            # Clean up file in case of error
            if os.path.exists(filepath):
                os.remove(filepath)
            return jsonify({"error": f"An error occurred during analysis: {str(e)}"}), 500

    return jsonify({"error": "Invalid file type. Only PDF files are allowed."}), 400

if __name__ == '__main__':
    port = int(os.getenv("PORT", 5000))
    app.run(host='0.0.0.0', port=port, debug=True)