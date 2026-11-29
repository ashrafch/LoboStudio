"use client";
import { useState } from "react";

export function ContactEmail({email}:{email:string}) {
 const [message,setMessage] = useState("");
 return <div className="contact-email">
  <label htmlFor="contact-message">Messaggio per lo studio</label>
  <textarea id="contact-message" rows={4} maxLength={1600} value={message} onChange={event=>setMessage(event.target.value)} />
  <a className="button" href={"mailto:"+email+"?subject="+encodeURIComponent("Richiesta allo studio")+"&body="+encodeURIComponent(message)}>Apri nella tua email ↗</a>
 </div>;
}
