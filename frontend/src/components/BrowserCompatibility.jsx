import React from 'react';

export default function BrowserCompatibility() {
  const isSpeechSupported = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
  const isTTSupported = 'speechSynthesis' in window;
  const isChrome = /Chrome/.test(navigator.userAgent) && /Google Inc/.test(navigator.vendor);
  const isEdge = /Edg/.test(navigator.userAgent);
  const isSafari = /Safari/.test(navigator.userAgent) && /Apple Computer/.test(navigator.vendor);

  if (isSpeechSupported && isTTSupported) {
    return null; // All features supported
  }

  return (
    <div className="browser-compatibility-warning">
      <h3>⚠️ Browser Compatibility Notice</h3>
      <div className="compatibility-details">
        {!isSpeechSupported && (
          <div className="warning-item">
            <strong>Voice Input:</strong> Not supported in this browser. 
            {!isChrome && !isEdge && !isSafari && (
              <span> Please use Chrome, Edge, or Safari for voice features.</span>
            )}
          </div>
        )}
        {!isTTSupported && (
          <div className="warning-item">
            <strong>Text-to-Speech:</strong> Not supported in this browser.
          </div>
        )}
        <div className="recommendation">
          <strong>Recommended browsers:</strong> Chrome, Edge, or Safari for full functionality.
        </div>
      </div>
    </div>
  );
}
