// UI Elements
const inputView = document.getElementById('input-view');
const readerView = document.getElementById('reader-view');
const startBtn = document.getElementById('start-btn');
const textInput = document.getElementById('text-input');
const fileInput = document.getElementById('file-input');

const leftSpan = document.querySelector('.left');
const pivotSpan = document.querySelector('.pivot');
const rightSpan = document.querySelector('.right');

const playPauseBtn = document.getElementById('play-pause-btn');
const rewindBtn = document.getElementById('rewind-btn');
const backBtn = document.getElementById('back-btn');
const wpmSlider = document.getElementById('wpm-slider');
const wpmDisplay = document.getElementById('wpm-display');

// Tell PDF.js where to find its worker file
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// State Variables
let words = [];
let currentIndex = 0;
let isPlaying = false;
let wpm = parseInt(wpmSlider.value);
let timer = null;

// --- 1. Text Parsing & File Handling ---

// --- 1. Text Parsing & File Handling ---

fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.name.toLowerCase().endsWith('.pdf')) {
        // --- Handle PDF Files ---
        textInput.value = "Extracting text from PDF, please wait...";
        
        try {
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            let fullText = "";

            // Loop through each page
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                
                // Extract strings and join them with a space
                const pageText = textContent.items.map(item => item.str).join(' ');
                fullText += pageText + " ";
            }

            // --- The Cleanup Phase ---
            
            // 1. Remove Bullet Points (Common characters used in slides)
            fullText = fullText.replace(/[•○*\->]/g, '');

            // 2. Remove Parentheses
            fullText = fullText.replace(/[()]/g, '');

            // 3. Fix Punctuation Spacing (Remove space before punctuation)
            // This looks for a space followed by punctuation and replaces it with just the punctuation.
            fullText = fullText.replace(/\s+([.,?!;:])/g, '$1');

            // 4. Final Cleanup: replace multiple spaces/newlines with a single space
            fullText = fullText.replace(/\s+/g, ' ').trim();
            
            textInput.value = fullText;
            
        } catch (error) {
            textInput.value = "Error reading PDF. Please try copying and pasting the text instead.";
            console.error(error);
        }

    } else {
        // --- Handle TXT Files ---
        const reader = new FileReader();
        reader.onload = (event) => {
            textInput.value = event.target.result;
        };
        reader.readAsText(file);
    }
});

startBtn.addEventListener('click', () => {
    const rawText = textInput.value.trim();
    if (!rawText) return;

    // Replace newlines and multiple spaces, then split into an array
    words = rawText.replace(/\s+/g, ' ').split(' ');
    
    if (words.length > 0) {
        currentIndex = 0;
        inputView.classList.remove('active');
        readerView.classList.add('active');
        displayWord(currentIndex);
    }
});

// --- 2. The ORP Algorithm ---

// Calculates the optimal red letter index based on word length
function getPivotIndex(word) {
    const len = word.length;
    if (len <= 1) return 0;
    if (len <= 5) return 1;
    if (len <= 9) return 2;
    if (len <= 13) return 3;
    return 4;
}

function displayWord(index) {
    if (index >= words.length || index < 0) return;
    
    const word = words[index];
    const pivotIdx = getPivotIndex(word);
    
    // Split the word into the three visual chunks
    leftSpan.textContent = word.slice(0, pivotIdx);
    pivotSpan.textContent = word.slice(pivotIdx, pivotIdx + 1);
    rightSpan.textContent = word.slice(pivotIdx + 1);
}

// --- 3. The Playback Engine ---

function play() {
    isPlaying = true;
    playPauseBtn.textContent = "Pause";
    
    // Math: 60,000 milliseconds in a minute / Words Per Minute = ms per word
    const msPerWord = 60000 / wpm;
    
    timer = setInterval(() => {
        currentIndex++;
        if (currentIndex >= words.length) {
            pause(); // Stop at the end of the text
            currentIndex = words.length - 1;
        } else {
            displayWord(currentIndex);
        }
    }, msPerWord);
}

function pause() {
    isPlaying = false;
    playPauseBtn.textContent = "Play";
    clearInterval(timer);
}

// Toggle Play/Pause
playPauseBtn.addEventListener('click', () => {
    if (isPlaying) {
        pause();
    } else {
        if (currentIndex >= words.length - 1) currentIndex = 0; // Restart if at end
        play();
    }
});

// Rewind 10 words
rewindBtn.addEventListener('click', () => {
    currentIndex = Math.max(0, currentIndex - 10);
    displayWord(currentIndex);
});

// Return to Input View
backBtn.addEventListener('click', () => {
    if (isPlaying) {
        pause();
    }
    readerView.classList.remove('active');
    inputView.classList.add('active');
});

// Update WPM in real-time
wpmSlider.addEventListener('input', (e) => {
    wpm = parseInt(e.target.value);
    wpmDisplay.textContent = `${wpm} WPM`;
    
    // If it's playing, restart the interval so the speed change takes effect immediately
    if (isPlaying) {
        pause();
        play();
    }
});

// --- 4. Keyboard Shortcuts ---

document.addEventListener('keydown', (e) => {
    // Only listen for shortcuts if the reader view is active
    if (!readerView.classList.contains('active')) return;

    switch (e.key) {
        case ' ': // Spacebar
            e.preventDefault(); // Prevents page from scrolling down
            playPauseBtn.click(); // Triggers the existing play/pause logic
            break;
            
        case 'ArrowUp':
            e.preventDefault();
            // Increase by 10, cap at the slider's max value
            wpmSlider.value = Math.min(parseInt(wpmSlider.value) + 10, parseInt(wpmSlider.max));
            wpmSlider.dispatchEvent(new Event('input')); // Triggers the slider's logic
            break;
            
        case 'ArrowDown':
            e.preventDefault();
            // Decrease by 10, cap at the slider's min value
            wpmSlider.value = Math.max(parseInt(wpmSlider.value) - 10, parseInt(wpmSlider.min));
            wpmSlider.dispatchEvent(new Event('input'));
            break;
            
        case 'r':
        case 'R':
            currentIndex = 0;
            displayWord(currentIndex);
            // Note: If it is already playing, it will seamlessly keep playing from the start!
            break;
    }
});