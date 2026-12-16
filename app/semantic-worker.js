const TRANSFORMERS_URL="https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.2.0/+esm";
const MODEL_ID="Xenova/paraphrase-multilingual-MiniLM-L12-v2";
let extractor=null,initializing=null;

function postError(requestId,error){self.postMessage({type:"error",requestId,error:error?.message||String(error)})}
function dot(a,b){let n=0;for(let i=0;i<Math.min(a.length,b.length);i++)n+=a[i]*b[i];return n}

async function init(requestId){
  if(extractor)return;
  if(!initializing){
    initializing=(async()=>{
      const mod=await import(TRANSFORMERS_URL),{pipeline,env}=mod;
      env.allowLocalModels=false;env.useBrowserCache=true;
      try{if(env.backends?.onnx?.wasm){env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.simd=true}}catch(_){/* 안전 기본값 유지 */}
      extractor=await pipeline("feature-extraction",MODEL_ID,{device:"wasm",progress_callback:p=>self.postMessage({type:"progress",requestId,progress:Number(p.progress||0),text:p.file||p.status||"모델 준비 중"})});
    })();
  }
  try{await initializing}finally{initializing=null}
}

async function analyze(requestId,candidates,anchors){
  await init(requestId);
  const texts=[...anchors.map(x=>x.text),...candidates.map(x=>x.text)];
  const output=await extractor(texts,{pooling:"mean",normalize:true});
  const vectors=output.tolist(),anchorVectors=vectors.slice(0,anchors.length),candidateVectors=vectors.slice(anchors.length),matches=[];
  for(let i=0;i<anchors.length;i++){
    let best=null;
    for(let j=0;j<candidates.length;j++){
      const score=dot(anchorVectors[i],candidateVectors[j]);
      if(!best||score>best.score)best={key:anchors[i].key,kind:anchors[i].kind,anchor:anchors[i].text,sentenceId:candidates[j].id,text:candidates[j].text,score};
    }
    if(best)matches.push(best);
  }
  return{model:MODEL_ID,candidateCount:candidates.length,anchorCount:anchors.length,matches};
}

self.addEventListener("message",async event=>{
  const msg=event.data||{},requestId=msg.requestId;
  try{
    if(msg.type==="init"){await init(requestId);self.postMessage({type:"ready",requestId});return}
    if(msg.type==="analyze"){const result=await analyze(requestId,msg.candidates||[],msg.anchors||[]);self.postMessage({type:"result",requestId,result});return}
    throw new Error("지원하지 않는 검색 작업입니다.");
  }catch(e){postError(requestId,e)}
});
