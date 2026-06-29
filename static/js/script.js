document.addEventListener("DOMContentLoaded", () => {
    // ==========================================================================
    // 1. DOM SELECTORS
    // ==========================================================================
    const elements = {
        form: document.getElementById("analyzerForm"),
        fileInput: document.getElementById("resumeFileInput"),
        dropZone: document.getElementById("dropZone"),
        fileNameDisplay: document.getElementById("fileNameDisplay"),
        jobDescription: document.getElementById("jobDescription"),
        analyzeBtn: document.getElementById("analyzeBtn"),
        
        // Status panels
        emptyState: document.getElementById("emptyState"),
        loadingState: document.getElementById("loadingState"),
        errorState: document.getElementById("errorState"),
        errorMessage: document.getElementById("errorMessage"),
        retryBtn: document.getElementById("retryBtn"),
        resultsDashboard: document.getElementById("resultsDashboard"),
        
        // Dashboard dynamic outputs
        scoreCircle: document.getElementById("scoreCircle"),
        scoreVal: document.getElementById("scoreVal"),
        recommendationBadge: document.getElementById("recommendationBadge"),
        executiveSummary: document.getElementById("executiveSummaryText"),
        matchedSkills: document.getElementById("matchedSkillsList"),
        missingSkills: document.getElementById("missingSkillsList"),
        strengths: document.getElementById("strengthsList"),
        weaknesses: document.getElementById("weaknessesList"),
        suggestions: document.getElementById("suggestionsList")
    };

    // Constant for circular score ring calculation
    const SCORE_RING_CIRCUMFERENCE = 2 * Math.PI * 50; // Radius (r) = 50

    // Initialize SVG dasharray
    if (elements.scoreCircle) {
        elements.scoreCircle.style.strokeDasharray = `${SCORE_RING_CIRCUMFERENCE}`;
        elements.scoreCircle.style.strokeDashoffset = `${SCORE_RING_CIRCUMFERENCE}`;
    }

    // ==========================================================================
    // 2. STATE MANAGER
    // ==========================================================================
    function setUIState(state) {
        // Hide all major feedback and visual states
        elements.emptyState.classList.add("hidden");
        elements.loadingState.classList.add("hidden");
        elements.errorState.classList.add("hidden");
        elements.resultsDashboard.classList.add("hidden");

        // Toggle state controls
        elements.analyzeBtn.disabled = (state === "loading");

        switch (state) {
            case "empty":
                elements.emptyState.classList.remove("hidden");
                break;
            case "loading":
                elements.loadingState.classList.remove("hidden");
                break;
            case "error":
                elements.errorState.classList.remove("hidden");
                break;
            case "results":
                elements.resultsDashboard.classList.remove("hidden");
                break;
        }
    }

    // ==========================================================================
    // 3. FILE DRAG & DROP & CLICK HANDLERS
    // ==========================================================================
    
    // Clicking the drop zone triggers the hidden file input
    elements.dropZone.addEventListener("click", (e) => {
    if (e.target !== elements.fileInput) {
        elements.fileInput.click();
    }
    });
    elements.fileInput.addEventListener("click", (e) => {
       e.stopPropagation();
    });

    // Keyboard support for accessibility (Enter or Space to select file)
    elements.dropZone.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            elements.fileInput.click();
        }
    });

    // Prevent default browser reactions for drag and drop
    ["dragenter", "dragover", "dragleave", "drop"].forEach(eventName => {
        elements.dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    // Visual indicators on drag interactions
    ["dragenter", "dragover"].forEach(eventName => {
        elements.dropZone.addEventListener(eventName, () => {
            elements.dropZone.classList.add("drag-over");
        }, false);
    });

    ["dragleave", "drop"].forEach(eventName => {
        elements.dropZone.addEventListener(eventName, () => {
            elements.dropZone.classList.remove("drag-over");
        }, false);
    });

    // Handle dropped files
    elements.dropZone.addEventListener("drop", (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    });

    // File input change detection
    elements.fileInput.addEventListener("change", function() {
        handleFiles(this.files);
    });

    // Validate and process the file
    function handleFiles(files) {
        if (files.length === 0) return;
        
        const file = files[0];
        
        // Ensure PDF format verification
        if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
            alert("Format mismatch: Please select a valid PDF resume file.");
            clearFileSelection();
            return;
        }

        // Assign file to input element if it came from drag and drop
        elements.fileInput.files = files;
        elements.fileNameDisplay.textContent = file.name;
    }

    function clearFileSelection() {
        elements.fileInput.value = "";
        elements.fileNameDisplay.textContent = "No file selected";
    }

    // ==========================================================================
    // 4. API INTEGRATION & RESPONSE PARSING
    // ==========================================================================
    elements.form.addEventListener("submit", async (e) => {
        e.preventDefault();

        // Guard validation
        if (!elements.fileInput.files || elements.fileInput.files.length === 0) {
            alert("Action required: Please upload a PDF resume before proceeding.");
            return;
        }

        if (!elements.jobDescription.value.trim()) {
            alert("Action required: Please input a target job description.");
            return;
        }

        setUIState("loading");

        // Package form payload
        const formData = new FormData();
        formData.append("resume", elements.fileInput.files[0]);
        formData.append("job_description", elements.jobDescription.value.trim());

        try {
            const response = await fetch("/analyze", {
                method: "POST",
                body: formData
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || "A system level processing fault occurred.");
            }

            renderDashboard(result);
            setUIState("results");

        } catch (error) {
            elements.errorMessage.textContent = error.message || "Network lost or backend system error.";
            setUIState("error");
        }
    });

    elements.retryBtn.addEventListener("click", () => {
        setUIState("empty");
    });

    // ==========================================================================
    // 5. RENDERING PIPELINE
    // ==========================================================================
    function renderDashboard(data) {
        // 1. Animate ATS score ring and number
        const score = parseInt(data.ats_score, 10) || 0;
        updateScoreRing(score);

        // 2. Format Recommendation badge
        const recommendation = (data.recommendation || "Shortlist").trim();
        elements.recommendationBadge.textContent = recommendation;
        
        // Clear old classes and map correct status layout color
        elements.recommendationBadge.className = "badge-display";
        const recommendationClean = recommendation.toLowerCase().replace(/\s+/g, "");
        if (recommendationClean.includes("strongbuy")) {
            elements.recommendationBadge.classList.add("badge-strongbuy");
        } else if (recommendationClean.includes("buy") || recommendationClean.includes("shortlist")) {
            elements.recommendationBadge.classList.add("badge-shortlist");
        } else if (recommendationClean.includes("reject")) {
            elements.recommendationBadge.classList.add("badge-reject");
        } else {
            elements.recommendationBadge.classList.add("badge-shortlist");
        }

        // 3. Render Executive summary paragraph
        elements.executiveSummary.textContent = data.summary || "Summary generation unavailable.";

        // 4. Bind lists and structural outputs securely
        bindTextList(elements.matchedSkills, data.matched_skills, "li", "Skill verified");
        bindTextList(elements.missingSkills, data.missing_skills, "li", "Pending qualification");
        bindTextList(elements.strengths, data.strengths, "li");
        bindTextList(elements.weaknesses, data.weaknesses, "li");
        bindTextList(elements.suggestions, data.suggestions, "li");
    }

    // Mathematical SVG transition calculation
    function updateScoreRing(score) {
        // Enforce boundary values
        const cleanScore = Math.max(0, Math.min(100, score));
        elements.scoreVal.textContent = cleanScore;

        const offsetValue = SCORE_RING_CIRCUMFERENCE - (cleanScore / 100) * SCORE_RING_CIRCUMFERENCE;
        
        // Execute animated translation in standard UI cycle
        setTimeout(() => {
            elements.scoreCircle.style.strokeDashoffset = offsetValue;
        }, 150);
    }

    // Helper for generating dynamic nodes inside arrays safely
    function bindTextList(parentElement, dataArray, nodeType = "li", defaultPlaceholder = "No points specified") {
        parentElement.innerHTML = ""; // Empty previous renders safely
        
        if (!dataArray || !Array.isArray(dataArray) || dataArray.length === 0) {
            const fallbackNode = document.createElement(nodeType);
            fallbackNode.textContent = defaultPlaceholder;
            fallbackNode.className = "text-muted";
            parentElement.appendChild(fallbackNode);
            return;
        }

        dataArray.forEach(textItem => {
            if (textItem && textItem.trim()) {
                const itemNode = document.createElement(nodeType);
                itemNode.textContent = textItem.trim();
                parentElement.appendChild(itemNode);
            }
        });
    }
});