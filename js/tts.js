// English text-to-speech with the device voices.
let voice = null;

function pickVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const en = voices.filter((v) => /^en[-_]/i.test(v.lang));
  const prefer = ['Samantha', 'Ava', 'Allison', 'Nicky', 'Google US English', 'Karen', 'Daniel'];
  for (const name of prefer) {
    const v = en.find((x) => x.name.indexOf(name) >= 0);
    if (v) return v;
  }
  return en.find((v) => /en[-_]US/i.test(v.lang)) || en[0] || null;
}

if ('speechSynthesis' in window) {
  voice = pickVoice();
  window.speechSynthesis.onvoiceschanged = () => {
    voice = pickVoice();
  };
}

export function canSpeak() {
  return 'speechSynthesis' in window;
}

export function speak(text, rate) {
  if (!canSpeak() || !text) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[[\]]/g, ''));
  u.lang = 'en-US';
  if (voice) u.voice = voice;
  u.rate = rate || 0.92;
  synth.speak(u);
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}
