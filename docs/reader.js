'use strict';
importScripts('session.js');
onmessage=async ({data})=>{
  try{
    let last=-5;
    const report=await readSession(data,pct=>{
      if(pct>=last+5){postMessage({pct});last=pct}
    });
    postMessage({report});
  }catch(e){
    postMessage({error:e.message==='limit'?'Choose a file under 512 MiB.':e.message==='line'?'A record exceeds 8 MiB. Use one event per line.':'Cannot read this file. Try a local JSONL export.'});
  }
};
