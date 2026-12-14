"use client";
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from "react";
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:"accepted"|"dismissed"}>};
type State={ready:boolean;standalone:boolean;available:boolean;busy:boolean;message:string;requestInstall:()=>Promise<void>};
const InstallContext=createContext<State|null>(null);
export function useAppInstall(){return useContext(InstallContext);}
export default function InstallProvider({children}:{children:ReactNode}){
 const pending=useRef<InstallEvent|null>(null),inFlight=useRef(false);
 const [ready,setReady]=useState(false),[standalone,setStandalone]=useState(false),[available,setAvailable]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>{
  const media=window.matchMedia("(display-mode: standalone)");
  const sync=()=>{const installed=media.matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;setStandalone(installed);if(installed){pending.current=null;setAvailable(false);}};
  const onPrompt=(e:Event)=>{
   const value=e as InstallEvent;if(typeof value.prompt!=="function"||!value.userChoice)return;
   e.preventDefault();pending.current=value;setAvailable(true);
  };
  const onInstalled=()=>{pending.current=null;setAvailable(false);setMessage("Your browser reported installation complete. Open KALËTHON from its new icon.");};
  window.addEventListener("beforeinstallprompt",onPrompt);
  window.addEventListener("appinstalled",onInstalled);
  media.addEventListener("change",sync);
  sync();setReady(true);
  return()=>{window.removeEventListener("beforeinstallprompt",onPrompt);window.removeEventListener("appinstalled",onInstalled);media.removeEventListener("change",sync);pending.current=null;};
 },[]);
 const requestInstall=useCallback(async()=>{
  const prompt=pending.current;if(!prompt||inFlight.current)return;
  // A deferred prompt is single-use. Only a direct user click invokes it.
  pending.current=null;inFlight.current=true;setAvailable(false);setBusy(true);setMessage("");
  try{await prompt.prompt();const choice=await prompt.userChoice;setMessage(choice.outcome==="accepted"?"Installation request accepted by the browser. Look for the KALËTHON icon.":"Installation dismissed. You can still use KALËTHON in your browser.");}
  catch{setMessage("The browser install prompt is unavailable. Use the installation steps below.");}
  finally{inFlight.current=false;setBusy(false);}
 },[]);
 return <InstallContext.Provider value={{ready,standalone,available,busy,message,requestInstall}}>{children}</InstallContext.Provider>;
}
