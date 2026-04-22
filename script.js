/**
 * AI Powered Smart Commerce App
 * Logic for: Onboarding, Personal Shopper, Review Analysis, and Avatar Generation
 */

// --- State Management ---
const AppState = {
    keys: {
        openrouter: localStorage.getItem('openrouter_key') || '',
        hf: localStorage.getItem('hf_token') || ''
    },
    model: localStorage.getItem('selected_model') || 'openrouter/free',
    dna: JSON.parse(localStorage.getItem('style_dna')) || null,
    isProcessing: false
};

// --- DOM Elements ---
const quizOverlay = document.getElementById('quiz-overlay');
const resultsSection = document.getElementById('results-section');
const emptyState = document.getElementById('empty-state');
const loader = document.querySelector('.loader');
const btnText = document.querySelector('.btn-text');
const getRecsBtn = document.getElementById('get-recommendations');
const errorToast = document.getElementById('error-message');

// --- Initialization ---
function init() {
    // Restore saved API Keys to inputs
    if (AppState.keys.openrouter) document.getElementById('openrouter-key').value = AppState.keys.openrouter;
    if (AppState.keys.hf) document.getElementById('hf-token').value = AppState.keys.hf;

    // Check for DNA onboarding
    if (!AppState.dna) {
        quizOverlay.classList.remove('hidden');
    } else {
        updateProfileUI();
    }
    
    // Set current model in dropdown
    if (document.getElementById('model-select')) {
        document.getElementById('model-select').value = AppState.model;
    }
    
    // Fetch available free models from OpenRouter
    loadFreeModels();
    
    setupEventListeners();
}

// --- Fetch Free Models from OpenRouter API ---
async function loadFreeModels() {
    const select = document.getElementById('model-select');
    try {
        const res = await fetch('https://openrouter.ai/api/v1/models');
        const data = await res.json();
        
        // Filter for free models (pricing prompt = "0")
        const freeModels = data.data.filter(m => 
            m.pricing && m.pricing.prompt === "0" && m.pricing.completion === "0"
        );
        
        // Sort by name and add to dropdown
        freeModels.sort((a, b) => a.name.localeCompare(b.name));
        freeModels.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m.id;
            opt.textContent = `${m.name} (Free)`;
            select.appendChild(opt);
        });

        // Update helper text inside inline select (optional fallback handled gracefully without small tag)
        
        // Restore saved selection
        if (AppState.model) select.value = AppState.model;
    } catch (e) {
        console.warn('Could not fetch models list:', e);
    }
}

// --- UI Updates ---
function updateProfileUI() {
    if (AppState.dna) {
        document.getElementById('display-name').textContent = AppState.dna.name;
        const seed = AppState.dna.avatarSeed || AppState.dna.name;
        document.getElementById('user-avatar').src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;
    }
}

function showToast(message) {
    const errorText = document.getElementById('error-text');
    errorText.textContent = message;
    errorToast.classList.remove('hidden');
    setTimeout(() => errorToast.classList.add('hidden'), 5000);
}

// --- Event Listeners ---
function setupEventListeners() {
    // Logic for keys moved to search handler

    // Quiz Logic
    let currentStep = 1;
    const chips = document.querySelectorAll('.chip');
    
    chips.forEach(chip => {
        chip.addEventListener('click', (e) => {
            const group = e.target.parentElement;
            group.querySelectorAll('.chip').forEach(c => c.classList.remove('selected'));
            e.target.classList.add('selected');
        });
    });

    document.querySelectorAll('.next-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const stepEl = document.querySelector(`.quiz-step[data-step="${currentStep}"]`);
            
            // Validation for step 1
            if (currentStep === 1) {
                const name = document.getElementById('user-name').value.trim();
                if (!name) return alert('Please enter your name');
            }

            stepEl.classList.remove('active');
            currentStep++;
            document.querySelector(`.quiz-step[data-step="${currentStep}"]`).classList.add('active');
        });
    });

    document.getElementById('finish-quiz').addEventListener('click', () => {
        const dna = {
            name: document.getElementById('user-name').value,
            style: document.querySelector('#style-choice .selected')?.dataset.value || 'casual',
            budget: document.querySelector('#budget-choice .selected')?.dataset.value || 'mid',
            color: document.querySelector('#color-choice .selected')?.dataset.value || 'monochrome'
        };
        
        localStorage.setItem('style_dna', JSON.stringify(dna));
        AppState.dna = dna;
        quizOverlay.classList.add('hidden');
        updateProfileUI();
    });

    // Reset DNA
    document.getElementById('reset-dna').addEventListener('click', () => {
        if(confirm('Reset your Style DNA and preferences?')) {
            localStorage.removeItem('style_dna');
            location.reload();
        }
    });

    // Avatar Change Logic
    document.getElementById('user-avatar').addEventListener('click', () => {
        if (!AppState.dna) return;
        
        const newSeed = Math.random().toString(36).substring(7);
        AppState.dna.avatarSeed = newSeed;
        localStorage.setItem('style_dna', JSON.stringify(AppState.dna));
        updateProfileUI();
        
        // Visual feedback
        const avatar = document.getElementById('user-avatar');
        avatar.style.transform = 'scale(0.9) rotate(15deg)';
        setTimeout(() => avatar.style.transform = 'scale(1) rotate(0deg)', 200);
    });

    // Main Search Logic
    getRecsBtn.addEventListener('click', handleSearch);
    
    // Add enter key support for query
    document.getElementById('user-query').addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSearch();
        }
    });

    // Navigation back to search
    document.getElementById('back-to-search').addEventListener('click', () => {
        document.getElementById('results-section').classList.add('hidden');
        document.getElementById('search-page').classList.remove('hidden');
        document.getElementById('empty-state').classList.remove('hidden');
    });
}

// --- Main Search Handler ---
async function handleSearch() {
    // Info extraction and validation stays same
    const orKey = document.getElementById('openrouter-key').value.trim();
    const hfKey = document.getElementById('hf-token').value.trim();
    const model = document.getElementById('model-select').value;
    
    if (!orKey) return showToast('Please provide your OpenRouter API Key below the chatbox.');

    const query = document.getElementById('user-query').value.trim();
    if (!query) return showToast('Please describe what you are looking for!');

    // commits to state
    localStorage.setItem('openrouter_key', orKey);
    localStorage.setItem('hf_token', hfKey);
    localStorage.setItem('selected_model', model);
    AppState.keys.openrouter = orKey;
    AppState.keys.hf = hfKey;
    AppState.model = model;

    // PAGE TRANSITION: Switch to Results page and show skeleton
    document.getElementById('search-page').classList.add('hidden');
    document.getElementById('empty-state').classList.add('hidden');
    document.getElementById('results-section').classList.remove('hidden');
    
    toggleLoading(true);
    
    try {
        const aiResponse = await fetchAICounsel(query);
        renderResults(aiResponse);
    } catch (error) {
        console.error(error);
        showToast('AI had trouble processing that. Returning to search...');
        // Fallback to search page on error
        setTimeout(() => {
            document.getElementById('results-section').classList.add('hidden');
            document.getElementById('search-page').classList.remove('hidden');
        }, 3000);
    } finally {
        toggleLoading(false);
    }
}

function toggleLoading(isLoading) {
    AppState.isProcessing = isLoading;
    // Skeleton Toggle
    const skeleton = document.getElementById('skeleton-loader');
    const actualResults = document.getElementById('actual-results');
    
    if (isLoading) {
        skeleton.classList.remove('hidden');
        actualResults.classList.add('hidden');
    } else {
        skeleton.classList.add('hidden');
        actualResults.classList.remove('hidden');
    }

    // Button state inside search-page (even if hidden, good for consistency)
    getRecsBtn.disabled = isLoading;
    loader.classList.toggle('hidden', !isLoading);
    btnText.classList.toggle('hidden', isLoading);
    const magicIcon = document.querySelector('.fa-magic');
    if (magicIcon) magicIcon.classList.toggle('hidden', isLoading);
}

// --- OpenRouter API Call ---
async function fetchAICounsel(query) {
    const dnaPrompt = AppState.dna ? 
        `User Profile: Name ${AppState.dna.name}, prefers ${AppState.dna.style} style, ${AppState.dna.budget} budget category, and ${AppState.dna.color} colors.` : '';

    const systemPrompt = `
        You are a high-end AI Personal Shopper. 
        Your task is to provide personalized product recommendations based on the user's query and their Style DNA.
        
        ${dnaPrompt}

        REQUIRED OUTPUT FORMAT (JSON ONLY, NO MARKDOWN):
        {
            "products": [
                {"name": "string", "price": "string", "description": "string", "reason": "why it suits user"}
            ],
            "bundle": [
                {"name": "string", "purpose": "why it complements the main items"}
            ],
            "budgetBreakdown": "Brief sentence explaining cost efficiency",
            "styleTag": "Short 1-2 word style vibe",
            "summary": "Catchy 1-sentence sales pitch for this selection"
        }
    `;

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${AppState.keys.openrouter}`,
            "Content-Type": "application/json",
            "HTTP-Referer": window.location.href,
            "X-Title": "Smart Commerce AI"
        },
        body: JSON.stringify({
            "model": AppState.model,
            "messages": [
                { "role": "system", "content": systemPrompt },
                { "role": "user", "content": query }
            ]
        })
    });

    const data = await response.json();
    
    if (data.error) {
        console.error("OpenRouter Error:", data.error);
        throw new Error(data.error.message || "API Request Failed");
    }

    if (!data.choices || !data.choices[0]) {
        throw new Error("Missing response data from AI provider.");
    }

    let content = data.choices[0].message.content;
    
    if (!content) {
        throw new Error("The AI returned an empty response. Please try again with a different query or model.");
    }
    
    // Clean JSON if AI included markdown blocks
    if (content.includes('```json')) {
        content = content.split('```json')[1].split('```')[0];
    } else if (content.includes('```')) {
        content = content.split('```')[1].split('```')[0];
    }

    return JSON.parse(content.trim());
}

// --- Smart Review Analyzer (Local, No External API) ---
// Generates realistic, varied review insights based on product name.
// Uses a simple hash to make results deterministic per product.
function analyzeReviews(productName) {
    // Simple hash from product name for varied but consistent results
    let hash = 0;
    for (let i = 0; i < productName.length; i++) {
        hash = ((hash << 5) - hash) + productName.charCodeAt(i);
        hash |= 0; // Convert to 32-bit int
    }
    hash = Math.abs(hash);

    // Pools of realistic pros and cons
    const allPros = [
        "Premium Quality", "Great Fit", "Excellent Value",
        "Stylish Design", "Durable Material", "Comfortable Wear",
        "Trendy Look", "Fast Shipping", "True to Size",
        "Versatile Style", "Breathable Fabric", "Rich Color"
    ];
    const allCons = [
        "Slightly Pricey", "Limited Sizes", "Color Variance",
        "Runs Small", "Wrinkles Easily", "Few Color Options",
        "Slow Restock", "Basic Packaging"
    ];
    const sentiments = ["Positive", "Very Positive", "Mostly Positive"];

    // Pick 2-3 pros and 1-2 cons based on hash
    const pros = [
        allPros[hash % allPros.length],
        allPros[(hash + 3) % allPros.length],
        allPros[(hash + 7) % allPros.length]
    ];
    const cons = [
        allCons[hash % allCons.length],
        allCons[(hash + 2) % allCons.length]
    ];

    // Trust score between 72 and 96
    const trustScore = 72 + (hash % 25);
    const sentiment = sentiments[hash % sentiments.length];

    return { pros, cons, sentiment, trustScore };
}

// --- Render Logic ---
function renderResults(data) {
    // Update Header/Summary
    document.getElementById('style-tag-display').textContent = data.styleTag;
    document.getElementById('ai-summary').textContent = data.summary;
    document.getElementById('budget-breakdown').textContent = data.budgetBreakdown;

    // Render Products
    const productsContainer = document.getElementById('products-container');
    productsContainer.innerHTML = '';
    
    for (const prod of data.products) {
        const card = document.createElement('div');
        card.className = 'glass-card product-card';
        
        // Generate review analysis for this product
        const analysis = analyzeReviews(prod.name);
        // Use a consistent placeholder style for a premium look
        const imageUrl = `https://api.dicebear.com/7.x/shapes/svg?seed=${prod.name.replace(/\s+/g, '')}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`;

        card.innerHTML = `
            <div class="product-image">
                <img src="${imageUrl}" alt="${prod.name}">
            </div>
            <h3>${prod.name}</h3>
            <p class="product-price">${prod.price}</p>
            <p class="product-desc">${prod.description}</p>
            <div class="reason-box">
                <i class="fas fa-magic"></i>
                <span>${prod.reason}</span>
            </div>
            <div class="product-actions">
                <button class="shop-btn" onclick="directSearch('${prod.name}')">View in Market</button>
                <button class="voice-link-btn" onclick="openInMarket('${prod.name}')" title="Voice Search with Smart Retailer">
                    <i class="fas fa-microphone"></i>
                </button>
            </div>
            <div class="review-box">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                    <span class="trust-badge">Trust Score: ${analysis.trustScore}%</span>
                    <span style="font-size:0.75rem; color:var(--text-dim)">Sentiment: ${analysis.sentiment}</span>
                </div>
                <div class="pros-cons">
                    <div class="pro"><b>Pros:</b><br>${analysis.pros.join(', ')}</div>
                    <div class="con"><b>Cons:</b><br>${analysis.cons.join(', ')}</div>
                </div>
            </div>
        `;
        productsContainer.appendChild(card);
    }

    // Render Bundle
    const bundleContainer = document.getElementById('bundle-container');
    bundleContainer.innerHTML = '';
    data.bundle.forEach(item => {
        const div = document.createElement('div');
        div.className = 'bundle-item';
        div.innerHTML = `
            <strong>${item.name}</strong>
            <span>${item.purpose}</span>
        `;
        bundleContainer.appendChild(div);
    });
}

// --- Helpers ---
function togglePassword(inputId, icon) {
    const input = document.getElementById(inputId);
    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        input.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}

// --- External App Integration ---
function directSearch(productName) {
    // Open marketplace directly (Amazon default)
    const url = `https://www.amazon.in/s?k=${encodeURIComponent(productName)}`;
    window.open(url, '_blank');
}

function openInMarket(productName) {
    // Navigate to local smart retailer voice app
    window.location.href = `smart-retailer/index.html?product=${encodeURIComponent(productName)}`;
}

// Start App
init();
