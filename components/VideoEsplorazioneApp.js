'use client';

import { useState } from 'react';

export default function VideoEsplorazioneApp() {
  const [aperto, setAperto] = useState(false);

  if (aperto) {
    return (
      <div className="esplorazione-app">
        <span className="esplorazione-app-titolo">Esplorazione APP</span>
        <span className="esplorazione-app-video">
          <iframe
            src="https://www.youtube-nocookie.com/embed/SjeFF6dJJF4?autoplay=1&rel=0&playsinline=1"
            title="Esplorazione APP"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      className="esplorazione-app"
      data-bounce="1"
      aria-label="Guarda il video Esplorazione APP"
      onClick={() => setAperto(true)}
    >
      <span className="esplorazione-app-titolo">Esplorazione APP</span>
      <span className="esplorazione-app-video">
        <img
          src="https://i.ytimg.com/vi/SjeFF6dJJF4/hqdefault.jpg"
          alt=""
          loading="lazy"
        />
        <span className="simbolo-video" aria-hidden="true">▶</span>
      </span>
    </button>
  );
}
