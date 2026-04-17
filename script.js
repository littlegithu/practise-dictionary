// DOM elements
const form = document.getElementById('searchForm');
const input = document.getElementById('wordInput');
const resultsDiv = document.getElementById('results');
const savedModal = document.getElementById('savedModal');
const signupModal = document.getElementById('signupModal');
const homeBtn = document.getElementById('homeBtn');
const savedBtn = document.getElementById('savedBtn');
const signupBtn = document.getElementById('signupBtn');
const savedListContainer = document.getElementById('savedWordsList');

// User session
let currentUser = localStorage.getItem('wordbankUser') || null;

// Helper: escape HTML to prevent injection
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>]/g, function(m) {
    if (m === '&') return '&amp;';
    if (m === '<') return '&lt;';
    if (m === '>') return '&gt;';
    return m;
  });
}

// ========== SAVED WORDS ==========
function getSaved() {
  if (!currentUser) return [];
  return JSON.parse(localStorage.getItem(`saved_${currentUser}`)) || [];
}

function saveWordToStorage(word, preview) {
  if (!currentUser) {
    alert('Please sign up to save words.');
    signupModal.style.display = 'block';
    return false;
  }
  let saved = getSaved();
  if (saved.find(w => w.word === word)) {
    alert(`"${word}" is already in your saved list.`);
    return false;
  }
  saved.push({ word, preview, note: '' });
  localStorage.setItem(`saved_${currentUser}`, JSON.stringify(saved));
  alert(`✓ "${word}" saved to your Wordbank.`);
  return true;
}

function deleteSavedWord(word) {
  let saved = getSaved().filter(w => w.word !== word);
  localStorage.setItem(`saved_${currentUser}`, JSON.stringify(saved));
  renderSavedList();
}

function updateWordNote(word, newNote) {
  let saved = getSaved();
  const item = saved.find(w => w.word === word);
  if (item) item.note = newNote;
  localStorage.setItem(`saved_${currentUser}`, JSON.stringify(saved));
  renderSavedList();
}

function renderSavedList() {
  const saved = getSaved();
  if (!saved.length) {
    savedListContainer.innerHTML = '<p style="color:#9b846b;">No saved words yet. Search and save your favourites.</p>';
    return;
  }
  savedListContainer.innerHTML = saved.map(item => `
    <div class="saved-word-item">
      <div class="saved-word-info">
        <strong style="font-size:1.1rem;">${escapeHtml(item.word)}</strong>
        <div style="font-size:0.8rem; color:#a5835a;">${escapeHtml(item.note) || 'Click edit to add a personal note'}</div>
      </div>
      <div class="saved-word-actions">
        <button class="edit-note" data-word="${escapeHtml(item.word)}" style="background:transparent; border:none; cursor:pointer; margin-right:8px;"><i class="fas fa-edit" style="color:#b88b4a;"></i></button>
        <button class="delete-word" data-word="${escapeHtml(item.word)}" style="background:transparent; border:none; cursor:pointer;"><i class="fas fa-trash-alt" style="color:#b67b5e;"></i></button>
      </div>
    </div>
  `).join('');
  document.querySelectorAll('.edit-note').forEach(btn => {
    btn.onclick = () => {
      const w = btn.dataset.word;
      const currentNote = getSaved().find(x => x.word === w)?.note || '';
      const newNote = prompt('Add/edit your note about this word:', currentNote);
      if (newNote !== null) updateWordNote(w, newNote);
    };
  });
  document.querySelectorAll('.delete-word').forEach(btn => {
    btn.onclick = () => { if (confirm('Remove from saved words?')) deleteSavedWord(btn.dataset.word); };
  });
}

// ========== DICTIONARY API ==========
async function fetchDefinition(word) {
  const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
  if (!res.ok) throw new Error(`"${word}" not found in historical records.`);
  return res.json();
}

function displayWordDefinition(entry, container) {
  const word = entry.word;
  const phonetic = entry.phonetic || entry.phonetics?.find(p => p.text)?.text || '';
  const audioUrl = entry.phonetics?.find(p => p.audio)?.audio || null;
  const preview = entry.meanings[0]?.definitions[0]?.definition.slice(0, 110) || '';

  let html = `<div class="word-header"><h2>${escapeHtml(word)}</h2> <span class="phonetic">${escapeHtml(phonetic)}</span></div>`;
  if (audioUrl) {
    html += `<button class="audio-icon-btn" data-audio="${escapeHtml(audioUrl)}"><i class="fas fa-volume-up"></i> Listen</button>`;
  } else {
    html += `<p class="no-audio" style="color:#9b846b;"><i class="fas fa-unlink"></i> No pronunciation audio</p>`;
  }

  entry.meanings.forEach(meaning => {
    meaning.definitions.forEach((def, idx) => {
      html += `
        <div class="definition-card">
          <div class="part-of-speech">${escapeHtml(meaning.partOfSpeech)}${idx > 0 ? ` (sense ${idx+1})` : ''}</div>
          <div class="definition-text">📖 ${escapeHtml(def.definition)}</div>
          ${def.example ? `<div class="example-text">✍️ “${escapeHtml(def.example)}”</div>` : ''}
        </div>
      `;
    });
    if (meaning.synonyms && meaning.synonyms.length) {
      const synonymsList = meaning.synonyms.slice(0,8).map(s => escapeHtml(s)).join(', ');
      html += `<div class="synonyms-block"><i class="fas fa-link"></i> <strong>Synonyms:</strong> ${synonymsList}</div>`;
    }
  });

  html += `<button class="save-word-btn" data-word="${escapeHtml(word)}" data-preview="${escapeHtml(preview)}"><i class="fas fa-bookmark"></i> Save this word</button>`;
  container.innerHTML = html;

  const audioBtn = container.querySelector('.audio-icon-btn');
  if (audioBtn) audioBtn.onclick = () => { const audio = new Audio(audioBtn.dataset.audio); audio.play().catch(e => console.warn); };
  const saveBtn = container.querySelector('.save-word-btn');
  if (saveBtn) saveBtn.onclick = () => saveWordToStorage(saveBtn.dataset.word, saveBtn.dataset.preview);
}

async function searchWord(query, container = resultsDiv) {
  container.innerHTML = '<div class="info-message" style="padding:1rem;"><i class="fas fa-spinner fa-pulse"></i> Consulting Wordbank archives...</div>';
  try {
    const data = await fetchDefinition(query);
    displayWordDefinition(data[0], container);
  } catch (err) {
    container.innerHTML = `<div class="error-message" style="background:#faf0ea; color:#b1624b; padding:1rem; border-radius:28px;">⚠️ ${escapeHtml(err.message)}. Please try another word or phrase.</div>`;
  }
}

// ========== EVENT LISTENERS ==========
form.onsubmit = e => {
  e.preventDefault();
  const val = input.value.trim();
  if (val) searchWord(val);
  else resultsDiv.innerHTML = '<div class="info-message">🔍 Enter a word to explore its definition and history.</div>';
};

document.querySelectorAll('.popular-word').forEach(btn => {
  btn.onclick = () => {
    input.value = btn.dataset.word;
    searchWord(btn.dataset.word);
  };
});

homeBtn.onclick = () => {
  input.value = '';
  resultsDiv.innerHTML = '<div class="info-message"><i class="fas fa-book-open"></i> Enter a word above to see definition, pronunciation, synonyms, and more.</div>';
};

savedBtn.onclick = () => {
  if (!currentUser) {
    alert('Sign up to save words');
    signupModal.style.display = 'block';
  } else {
    renderSavedList();
    savedModal.style.display = 'block';
  }
};

signupBtn.onclick = () => signupModal.style.display = 'block';

document.querySelectorAll('.close-modal').forEach(close => {
  close.onclick = () => {
    savedModal.style.display = 'none';
    signupModal.style.display = 'none';
  };
});

window.onclick = e => {
  if (e.target === savedModal) savedModal.style.display = 'none';
  if (e.target === signupModal) signupModal.style.display = 'none';
};

// ========== MOCK AUTH ==========
document.getElementById('mockAuthForm').onsubmit = e => {
  e.preventDefault();
  const name = document.getElementById('username').value.trim();
  if (name) {
    currentUser = name;
    localStorage.setItem('wordbankUser', name);
    document.getElementById('currentUserDisplay').innerHTML = `✅ Logged in as <strong>${escapeHtml(name)}</strong>`;
    alert(`Welcome, ${name}. Your saved words will be stored.`);
    signupModal.style.display = 'none';
  } else alert('Please enter a name');
};

if (currentUser) {
  document.getElementById('currentUserDisplay').innerHTML = `👤 Logged in as <strong>${escapeHtml(currentUser)}</strong>`;
}