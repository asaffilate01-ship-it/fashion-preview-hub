"use client";
import {useAppInstall} from "@/components/install-provider";
import styles from "./install.module.css";
export default function InstallPanel(){
 const state=useAppInstall();
 return <section className={styles.panel} aria-labelledby="install-action"><h2 id="install-action">Make KALËTHON yours.</h2>
 {state?.standalone?<p role="status">You are currently using the standalone web-app display.</p>:<><p>Install the main KALËTHON website as a web app where your browser supports it. No separate Teams app, account or download is required.</p>{state?.available&&<button type="button" disabled={state.busy} onClick={()=>void state.requestInstall()}>Install KALËTHON web app</button>}{!state?.ready?<p>Checking browser support…</p>:!state.available&&!state.busy?<p>Use your browser menu if the installation button is not offered.</p>:null}</>}
 {state?.busy&&<p role="status">Waiting for your browser’s installation choice…</p>}{state?.message&&<p role="status">{state.message}</p>}
 <div className={styles.steps}><article><h3>iPhone and iPad</h3><p>Open kalethon.com in Safari. Use Share, then Add to Home Screen, if offered. Confirm the web-app option if your device shows one.</p></article><article><h3>Android</h3><p>Open kalethon.com in your browser. Use the install button above or look for Install app / Add to Home screen in the browser menu.</p></article><article><h3>Desktop</h3><p>Use the browser’s install icon or menu when available. Otherwise bookmark the website and continue in your browser.</p></article></div>
 <p className={styles.note}>This is an installable website, not an App Store or Google Play release. Installation availability varies by device and browser. Account services, live stock, quotations, checkout and try-on still require an internet connection.</p></section>;
}
