"use client";
import { useState } from "react";

export function ContactEmail({ email }: { email: string }) {
  const [message, setMessage] = useState("");
  return (
    <div className="contact-email">
      <label htmlFor="contact-message">Messaggio per lo studio</label>
      <p id="contact-help">Il link apre il tuo programma di posta.</p>
      <textarea
        id="contact-message"
        aria-describedby="contact-help"
        rows={4}
        maxLength={1600}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />
      <a
        className="button"
        href={
          "mailto:" +
          email +
          (message
            ? "?subject=" +
              encodeURIComponent("Richiesta allo studio") +
              "&body=" +
              encodeURIComponent(message)
            : "")
        }
      >
        Apri il programma di posta ↗
      </a>
    </div>
  );
}
