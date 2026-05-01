export default function BrowserCompatibility() {
  const isSpeechSupported = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
  const isTTSSupported = 'speechSynthesis' in window;
  if (isSpeechSupported && isTTSSupported) return null;

  return (
    <div className="browser-compatibility-warning">
      <h3>Browser Compatibility Notice</h3>
      {!isSpeechSupported && <div className="warning-item">Voice input is not supported in this browser.</div>}
      {!isTTSSupported && <div className="warning-item">Text-to-speech is not supported in this browser.</div>}
    </div>
  );
}
