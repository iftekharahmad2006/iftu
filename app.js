document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const form = document.getElementById('planner-form');
    const formSection = document.querySelector('.form-section');
    const loadingState = document.getElementById('loading-state');
    const resultsSection = document.getElementById('results-section');
    const scheduleContent = document.getElementById('schedule-content');
    const resetBtn = document.getElementById('reset-btn');
    const copyBtn = document.getElementById('copy-btn');
    
    // Settings Elements
    const settingsBtn = document.getElementById('settings-btn');
    const settingsModal = document.getElementById('settings-modal');
    const closeModal = document.getElementById('close-modal');
    const saveSettings = document.getElementById('save-settings');
    const apiKeyInput = document.getElementById('api-key');
    const toggleKeyBtn = document.getElementById('toggle-key');
    const useMockDataCheckbox = document.getElementById('use-mock-data');

    // State
    let apiKey = localStorage.getItem('groq_api_key') || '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';
    let useMockData = localStorage.getItem('use_mock_data') === 'true'; // Default to false since we have a real key

    // Initialize UI from State
    apiKeyInput.value = apiKey;
    useMockDataCheckbox.checked = useMockData;

    // Set min date for exam to today
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('exam-date').setAttribute('min', today);

    // Form Submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const subject = document.getElementById('subject').value;
        const examDate = document.getElementById('exam-date').value;
        const studyHours = document.getElementById('study-hours').value;
        const level = document.querySelector('input[name="level"]:checked').value;

        if (!useMockData && !apiKey) {
            showToast('Please set your Groq API key in settings first.', 'error');
            openModal();
            return;
        }

        // Calculate days remaining
        const daysRemaining = Math.max(1, Math.ceil((new Date(examDate) - new Date()) / (1000 * 60 * 60 * 24)));

        // Show Loading
        formSection.classList.add('hidden');
        loadingState.classList.remove('hidden');

        try {
            const scheduleMarkdown = await generateSchedule({
                subject,
                examDate,
                daysRemaining,
                studyHours,
                level
            });

            // Parse Markdown to HTML using marked.js
            scheduleContent.innerHTML = marked.parse(scheduleMarkdown);
            
            // Show Results
            loadingState.classList.add('hidden');
            resultsSection.classList.remove('hidden');
            
        } catch (error) {
            console.error('Error generating schedule:', error);
            showToast(error.message || 'Failed to generate schedule.', 'error');
            
            // Revert UI
            loadingState.classList.add('hidden');
            formSection.classList.remove('hidden');
        }
    });

    // Reset Flow
    resetBtn.addEventListener('click', () => {
        resultsSection.classList.add('hidden');
        formSection.classList.remove('hidden');
        // Optional: form.reset(); // Keep previous values for easy tweaking
    });

    // Copy to Clipboard
    copyBtn.addEventListener('click', () => {
        const textToCopy = scheduleContent.innerText;
        navigator.clipboard.writeText(textToCopy).then(() => {
            showToast('Schedule copied to clipboard!', 'success');
        }).catch(err => {
            console.error('Failed to copy text: ', err);
            showToast('Failed to copy.', 'error');
        });
    });

    // Settings Modal Logic
    function openModal() {
        settingsModal.classList.remove('hidden');
    }

    function closeSettingsModal() {
        settingsModal.classList.add('hidden');
        // Reset inputs to current saved state if closed without saving
        apiKeyInput.value = apiKey;
        useMockDataCheckbox.checked = useMockData;
    }

    settingsBtn.addEventListener('click', openModal);
    closeModal.addEventListener('click', closeSettingsModal);
    
    // Close modal on click outside
    document.querySelector('.modal-backdrop').addEventListener('click', closeSettingsModal);

    // Save Settings
    saveSettings.addEventListener('click', () => {
        apiKey = apiKeyInput.value.trim();
        useMockData = useMockDataCheckbox.checked;
        
        localStorage.setItem('groq_api_key', apiKey);
        localStorage.setItem('use_mock_data', useMockData);
        
        settingsModal.classList.add('hidden');
        showToast('Settings saved successfully.', 'success');
    });

    // Toggle Password Visibility
    toggleKeyBtn.addEventListener('click', () => {
        const type = apiKeyInput.getAttribute('type') === 'password' ? 'text' : 'password';
        apiKeyInput.setAttribute('type', type);
        
        // Update SVG icon (Eye open/closed)
        if (type === 'text') {
            toggleKeyBtn.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                    <line x1="1" y1="1" x2="23" y2="23"></line>
                </svg>`;
        } else {
            toggleKeyBtn.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                </svg>`;
        }
    });

    // API Integration
    async function generateSchedule(data) {
        if (useMockData) {
            return generateMockSchedule(data);
        }

        const prompt = `Act as an expert study planner and academic coach. 
Create a comprehensive, optimized study schedule for a student with the following details:
- Subject: ${data.subject}
- Current Level: ${data.level}
- Time until Exam: ${data.daysRemaining} days
- Daily Study Time: ${data.studyHours} hours

Please structure the response clearly using Markdown formatting:
1. Start with a brief, encouraging introduction (max 2 sentences).
2. Create a high-level timeline divided into phases (e.g., Foundations, Deep Dive, Practice, Final Review).
3. Provide a typical weekly or daily breakdown showing how to distribute the ${data.studyHours} hours effectively.
4. Include 2-3 specific, actionable tips for studying this particular subject efficiently.
Make it well-structured, easy to read, and actionable. Do not output anything other than the markdown schedule.`;

        try {
            const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: 'llama-3.3-70b-versatile',
                    messages: [
                        { role: 'user', content: prompt }
                    ]
                })
            });

            if (!response.ok) {
                const errorData = await response.json();
                console.error('API Error:', errorData);
                throw new Error(errorData.error?.message || 'Failed to connect to Groq API.');
            }

            const result = await response.json();
            return result.choices[0].message.content;
            
        } catch (error) {
            // If it's a TypeError (usually CORS or network failure)
            if (error instanceof TypeError) {
                throw new Error('Network error or CORS policy blocked the request.');
            }
            throw error;
        }
    }

    // Mock Data Generator for Testing/UI Verification
    function generateMockSchedule(data) {
        return new Promise((resolve) => {
            setTimeout(() => {
                const markdown = `
### Your AI-Powered Study Plan for **${data.subject}**

You're starting at an **${data.level}** level with **${data.daysRemaining} days** to master this topic. Dedicating **${data.studyHours} hours** daily is a solid commitment. You've got this!

---

#### 📅 Phase Timeline

**Phase 1: Solidifying Foundations (Days 1-${Math.max(1, Math.floor(data.daysRemaining * 0.3))})**
Focus on understanding core concepts and principles. Do not move on until these are clear.

**Phase 2: Deep Application (Days ${Math.floor(data.daysRemaining * 0.3) + 1}-${Math.floor(data.daysRemaining * 0.7)})**
Tackle complex problems. Begin connecting different concepts together. 

**Phase 3: Intense Practice & Mock Exams (Days ${Math.floor(data.daysRemaining * 0.7) + 1}-${data.daysRemaining - 2})**
Do timed practice. Analyze your mistakes meticulously.

**Phase 4: Tapering & Final Review (Last 2 Days)**
Light review of cheat sheets. Rest well, hydrate, and prepare mentally.

---

#### ⏱️ Daily Rhythm (${data.studyHours} Hours/Day)

We recommend using the **Pomodoro Technique** (50 mins focus, 10 mins break) to maintain energy.

*   **Block 1 (${Math.max(0.5, (data.studyHours * 0.4).toFixed(1))} hrs): Active Learning** 
    *   Reading text, watching lectures, taking active notes.
*   **Block 2 (${Math.max(0.5, (data.studyHours * 0.4).toFixed(1))} hrs): Active Recall & Application**
    *   Flashcards, practice problems, or explaining concepts out loud (Feynman Technique).
*   **Block 3 (${(data.studyHours * 0.2).toFixed(1)} hrs): Spaced Repetition & Review**
    *   Reviewing material from previous days to lock it into long-term memory.

---

#### 💡 Pro-Tips for ${data.subject}

1.  **Focus on "Why" over "What":** Don't just memorize formulas or facts; understand the underlying mechanisms.
2.  **Teach it:** If you can't explain a concept simply, you don't understand it well enough yet.
3.  **Take High-Quality Breaks:** Step away from the screen. A 10-minute walk does wonders for memory consolidation.
`;
                resolve(markdown);
            }, 1500); // Simulate network delay
        });
    }

    // Utility: Toast Notifications
    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icon = type === 'success' 
            ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>'
            : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
            
        toast.innerHTML = `${icon} <span>${message}</span>`;
        
        document.getElementById('toast-container').appendChild(toast);
        
        // Remove element after animation finishes
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 3500);
    }
});
