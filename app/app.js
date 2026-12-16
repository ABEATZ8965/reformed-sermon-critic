const VERSION="V6.4.16-REFORMED-CONTEXT-EVIDENCE";
const RUBRIC_VERSION="R6.14-CONTEXT-EVIDENCE-2026-10-11";
const SEMANTIC_MODEL="Xenova/paraphrase-multilingual-MiniLM-L12-v2";
const SEMANTIC_VERSION="multilingual-minilm-wasm-q8-review-v2";
const CACHE_PREFIX="sermon-v6-4-16-context-evidence:";
const $=id=>document.getElementById(id);

const RUBRIC=[
  ["text_fidelity","본문 충실성",14],["exegesis","문맥/해석 정확성",12],["gospel","복음 중심성",12],
  ["reformed","개혁신학 적합성",12],["christocentric","그리스도 중심/구속사",10],["trinitarian","삼위일체 균형",8],
  ["law_gospel","율법과 복음의 구분",9],["application","적용의 적절성",9],["pastoral","목회적 배려/청중 적합성",7],["structure","구조와 전달 흐름",7]
];

const SEMANTIC_ANCHORS={
  text_fidelity:{positive:"설교가 본문의 핵심 명령과 중심 주제를 실제 문맥 안에서 정확히 설명한다.",caution:"설교가 본문보다 다른 이야기와 추측을 중심으로 전개되어 본문의 의미에서 벗어난다."},
  exegesis:{positive:"앞뒤 문맥과 저자와 청중과 역사적 배경을 살펴 본문의 뜻을 설명한다.",caution:"근거 없이 원어나 역사적 배경을 단정하고 자의적으로 영해한다."},
  gospel:{positive:"인간의 죄와 무능, 그리스도의 십자가와 부활, 하나님의 은혜와 믿음을 복음으로 연결한다.",caution:"인간의 노력과 선행과 성공을 구원의 조건처럼 제시한다."},
  reformed:{positive:"하나님의 주권과 은혜, 칭의와 성화, 언약과 섭리를 개혁신학적으로 설명한다.",caution:"인간의 공로나 자유의지를 구원의 결정적인 원인으로 제시한다."},
  christocentric:{positive:"예수 그리스도의 인격과 십자가와 부활과 중보와 성취를 설교의 중심에 연결한다.",caution:"그리스도의 사역 없이 도덕적인 행동과 인간의 결심만 강조한다."},
  trinitarian:{positive:"성부와 성자와 성령이 한 하나님이시며 각 위격의 구별과 사역을 균형 있게 설명한다.",caution:"삼위일체를 세 하나님으로 말하거나 각 위격을 혼동한다."},
  law_gospel:{positive:"율법이 죄를 드러내고 복음이 그리스도의 은혜와 구원을 선포한다는 관계를 구별한다.",caution:"순종과 선행을 하나님의 사랑이나 구원을 얻는 조건으로 제시한다."},
  application:{positive:"본문의 의미에서 청중의 삶과 회개와 믿음과 순종의 구체적인 적용을 도출한다.",caution:"본문과 관계없는 행동을 강요하거나 성공과 복을 약속한다."},
  pastoral:{positive:"고난과 연약함을 고려하여 위로와 소망과 공동체적 권면을 제공한다.",caution:"모욕과 정죄와 두려움으로 청중을 압박한다."},
  structure:{positive:"서론과 논지와 대지와 결론이 분명하고 본문 설명에서 적용으로 자연스럽게 진행한다.",caution:"논지의 순서와 전환이 불분명하거나 예화가 본문 흐름을 장시간 벗어나 핵심이 흐려진다."}
};

const SEMANTIC_CUES={
  text_fidelity:/(?:본문|구절|말씀|성경|계명|명령|뜻|의미)/,
  exegesis:/(?:문맥|앞절|뒷절|저자|수신자|당시|역사|원어|이스라엘|고대|배경)/,
  gospel:/(?:복음|십자가|부활|대속|은혜|믿음|구원|죄인|회개)/,
  reformed:/(?:주권|은혜|칭의|성화|언약|섭리|선택|예정|공로|자유의지|전적\s*타락)/,
  christocentric:/(?:예수|그리스도|십자가|부활|대속|중보|성취)/,
  trinitarian:/(?:성부|성자|성령|삼위|위격)/,
  law_gospel:/(?:율법|계명|십계명).{0,100}(?:복음|그리스도|십자가|은혜)|(?:복음|그리스도|십자가|은혜).{0,100}(?:율법|계명|십계명)/,
  application:/(?:그러므로|따라서|그렇기\s*때문에).{0,120}(?:오늘|우리|일상|회개|순종|기도|실천)/,
  pastoral:/(?:위로|소망|고난|연약|함께|서로|두려움|모욕|멍청|한심)/,
  structure:/(?:첫째|둘째|셋째|요약하면|정리하면|결론|다음으로|다시\s*본문)/
};

const signalMap={
  exegesis:{
    pos:[{label:"앞뒤 문맥",re:/(?:앞절|뒷절|앞뒤\s*문맥|문맥상)/},{label:"저자·청중",re:/(?:저자|수신자|당시\s*청중|이스라엘에게|언약\s*백성)/},{label:"본문 구조",re:/(?:본문의\s*구조|이\s*단락|이\s*구절의\s*흐름)/},{label:"역사적 배경",re:/(?:역사적\s*배경|당시의\s*상황|고대\s*근동)/}],
    neg:[{label:"근거 없는 원어 단정",re:/원어(?:로|가)?\s*(?:무조건|반드시)/},{label:"자의적 영해",re:/영적으로\s*해석하면\s*(?:무조건|반드시)/},{label:"신명·문화권 혼동",re:/(?:시바.{0,60}코끼리\s*얼굴|코끼리\s*얼굴.{0,60}시바)/}]
  },
  gospel:{
    pos:[{label:"십자가·대속",re:/(?:십자가|대속|대신\s*죽|죽으심)/},{label:"부활",re:/부활/},{label:"은혜",re:/(?:은혜로|오직\s*은혜|값없이)/},{label:"믿음",re:/(?:믿음으로|오직\s*믿음|(?:예수|그리스도|복음).{0,60}(?:믿|신뢰)|(?:믿|신뢰).{0,60}(?:예수|그리스도|복음))/},{label:"회개",re:/회개/},{label:"구원",re:/(?:구원|구속)/},{label:"죄와 무능",re:/(?:죄인|죄와\s*허물|전적\s*타락|스스로\s*구원할\s*수\s*없|무능)/}],
    neg:[{label:"행위구원",re:/(?:착하게|열심히|성공)\s*(?:살면|하면)\s*(?:구원|하나님의\s*사랑)/},{label:"복음 없는 도덕주의",re:/(?:예수|그리스도|십자가|복음).{0,80}(?:없이|빼고).{0,60}(?:착하게|결심|노력)/}]
  },
  reformed:{
    pos:[{label:"하나님의 주권",re:/하나님의\s*주권|주권적으로/},{label:"언약",re:/언약/},{label:"칭의",re:/칭의|의롭다\s*하심/},{label:"성화",re:/성화/},{label:"선택·예정",re:/(?:하나님|그리스도|창세\s*전).{0,100}(?:택하|선택하|예정하)|(?:택하심|예정하심|예정론)/},{label:"섭리",re:/섭리/},{label:"전적 타락",re:/전적\s*타락/},{label:"오직 은혜·믿음",re:/오직\s*(?:은혜|믿음)/}],
    neg:[{label:"인간 공로",re:/인간의\s*공로|행위로\s*의롭/},{label:"조건적 구원",re:/조건으로\s*구원|구원받기\s*위해\s*(?:순종|봉사|헌금)/},{label:"인간 의지의 결정성",re:/인간의\s*(?:자유)?의지가\s*구원을\s*결정/}]
  },
  christocentric:{
    pos:[{label:"그리스도의 인격",re:/(?:예수|그리스도|그분).{0,180}(?:참\s*하나님|참\s*사람|하나님의\s*아들|육신을\s*입|성육신|신성과\s*인성|중보자)|하나님의\s*아들(?:인|이신)?\s*(?:예수|그리스도)/},{label:"중보",re:/중보자|중보하/},{label:"십자가·대속",re:/십자가|대속|대신\s*죽/},{label:"부활",re:/부활/},{label:"성취",re:/그리스도.{0,30}성취|예수님.{0,30}성취/},{label:"그리스도와의 연합",re:/그리스도\s*안에서|그리스도와\s*연합/}],
    neg:[{label:"그리스도 배제",re:/(?:예수|그리스도)\s*없이/}]
  },
  trinitarian:{
    pos:[{label:"세 위격 언급",re:/성부.{0,40}성자.{0,40}성령/},{label:"한 하나님",re:/(?:성부.{0,50}성자.{0,50}성령.{0,40}(?:한|하나)|삼위.{0,20}한\s*하나님)/},{label:"위격의 구별",re:/(?:성부.{0,80}(?:보내|뜻)|성자.{0,80}(?:성취|대속)|성령.{0,80}(?:적용|내주|거듭))/}],
    neg:[{label:"삼신론",re:/삼위일체는\s*세\s*하나님/},{label:"양태론적 혼동",re:/(?:성부가\s*성자가|성자가\s*성령이)\s*되/},{label:"비인격적 하나님",re:/하나님은\s*에너지/}]
  },
  application:{
    pos:[{label:"본문-적용 연결",re:/(?:그러므로|따라서|그러니|그렇기\s*때문에).{0,150}(?:여러분|우리|일상).{0,100}(?:믿|회개|순종|기도|말씀|소망|용서|사랑|섬)/},{label:"청중의 삶",re:/(?:오늘\s*우리는|우리의\s*삶|삶에서|일상\s*가운데(?:서)?)/},{label:"회개",re:/회개(?:를)?\s*(?:합시다|해야|하십시오|하라)/},{label:"순종",re:/순종(?:을)?\s*(?:합시다|해야|하십시오|하라)/},{label:"기도",re:/기도(?:를)?\s*(?:합시다|해야|하십시오|하라)/},{label:"믿음의 권면",re:/(?:부디|바랍니다|합시다|하십시오).{0,100}(?:믿음|예수|그리스도)|(?:예수|그리스도|믿음).{0,100}(?:바랍니다|원합니다|합시다|하십시오)/},{label:"죄에 맞서는 권면",re:/(?:우리|여러분).{0,100}죄.{0,55}(?:맞서|저항|싸워|싸우|타협하지|버텨)/},{label:"자녀다운 삶의 권면",re:/(?:자녀|아들|왕자|공주|백성).{0,100}(?:맞게\s*살|다운\s*(?:행동|행실|삶)|맞는\s*행동|드러내야)/},{label:"구체적 실천",re:/(?:용서(?:를)?\s*(?:합시다|해야)|사랑(?:을)?\s*(?:합시다|해야)|구제(?:를)?\s*(?:해야|합시다)|섬김|섬깁시다)/}],
    neg:[{label:"성공주의 강요",re:/무조건\s*성공|반드시\s*성공/},{label:"정죄적 책임 전가",re:/다\s*너\s*때문이다/},{label:"복의 거래화",re:/(?:헌금|봉사|기도).{0,30}(?:하면|해야).{0,30}(?:부자|성공|복을\s*받)/}]
  },
  pastoral:{
    pos:[{label:"위로",re:/위로/},{label:"소망",re:/소망|(?:하나님|아버지).{0,30}품(?:에|으로|에서|\s)|영원히\s*안식|다시\s*만날/},{label:"공동체적 권면",re:/(?:함께|서로).{0,30}(?:권면|세우|도우)/},{label:"고난 배려",re:/(?:고난|시험|힘든|어려움).{0,90}(?:힘내|힘을\s*내|잊지|위로|소망)/},{label:"자녀 됨의 위로",re:/(?:사랑하는\s*(?:아들|딸)|하나님\s*나라의\s*자녀).{0,80}(?:가치|잊지|힘|사랑)|(?:힘을\s*내|힘내).{0,80}(?:왕자|공주|자녀)/},{label:"청중 명시",re:/(?:청소년|학생들|성도님|새가족)/}],
    neg:[{label:"모욕적 표현",re:/(?:한심|멍청|쓸모없)/},{label:"가벼운 조롱·비속 예화",re:/(?:똥\s*싸는\s*신|더러울\s*것\s*같|시바견.{0,60}강아지)/},{label:"질병 정죄",re:/믿음이\s*없어서\s*병/},{label:"공포·수치 압박",re:/(?:창피한\s*줄|부끄러운\s*줄).{0,30}(?:알아야|아느냐)/}]
  },
  structure:{
    pos:[{label:"대지 표지",re:/(?:첫째로|둘째로|셋째로|첫째\s*[,.:：]|둘째\s*[,.:：]|셋째\s*[,.:：]|첫\s*번째로|두\s*번째로|세\s*번째로)/},{label:"요약",re:/(?:정리하면|요약하면|말씀을\s*정리)/},{label:"결론",re:/(?:결론적으로|마지막으로|결론은)/},{label:"논점 전환",re:/(?:이제\s*두\s*번째|다음으로|다시\s*본문으로)/}],
    neg:[]
  }
};

const FACT_CHECK_CLUSTERS=[
  {label:"구원의 무능과 의지 자체의 부재 구별 확인",re:/(?:의지|자기\s*뜻|내\s*뜻)(?:가|이|은|는)?\s*없(?:다|습|다는)|(?:어떤\s*것도|아무것도).{0,35}자유롭게\s*할\s*수\s*없/},
  {label:"그리스도의 자발적 순종·죽음 표현 확인",re:/(?:예수|그리스도|그분|죽음|십자가).{0,220}억지(?:로|\s*자신)|억지로.{0,45}(?:머무|죽|순종)/},
  {label:"죽음 이후 고통 표현·전사 확인",re:/죽고\s*나서.{0,65}(?:창|찔리).{0,35}고통/},

  {label:"자기·청중 비하 표현의 목회적 적절성 확인",re:/(?:버러지|쓰레기|괴물|괴소드).{0,35}(?:인생|죄인|우리|너희)|(?:우리|너희|인간).{0,50}(?:버러지|쓰레기|괴물|괴소드)/},
  {label:"전사·신학적 의미 충돌 확인",re:/사탄의\s*뜻대로.{0,20}주의\s*뜻대로|인간을\s*별하시|더러운\s*괴소드/},

  {label:"그리스도의 지옥·죽음 표현 확인 — 전사 확인 전 오류 확정·자동 감점 안 함",re:/(?:예수|그리스도|그분).{0,180}지옥.{0,30}(?:갇|고통|죽음)/},
  {label:"자연계시와 구원 지식의 구별 확인",re:/(?:세상|자연|창조세계).{0,60}하나님을\s*알\s*수\s*없/},
  {label:"뇌·의식 업로드 연구 사실확인",re:/(?:뇌|의식|정보).{0,60}컴퓨터|쥐까지.{0,30}성공/},
  {label:"진시황·수은 역사 사실확인",re:/진시황|수은.{0,20}먹/},
  {label:"작품 줄거리 사실확인",re:/은하철도\s*(?:999|구구)/},
  {label:"아담의 죽음 인식 추정 확인",re:/죽음에\s*대한\s*개념이\s*없/},
  {label:"자연재해와 타락·개별 죄의 인과 구별 확인",re:/(?:저주|죄).{0,100}(?:지진|해일|폭우)/},
  {label:"보통 생육법·출생 표현 명료화",re:/정상적으로\s*태어난/},
  {label:"분노하는 아버지 예화·청중 반응 검토",re:/(?:아빠|아버지).{0,80}(?:극대노|극대로|다\s*따라다녀)|전\s*매일\s*느껴/},
  {label:"불신자의 의도 일괄 대변 확인",re:/당당하게\s*지옥|(?:믿지\s*않는).{0,80}모든\s*사람.{0,50}이렇게/},

  {label:"시바·가네샤 신명 혼동 가능성",re:/(?:시바.{0,70}코끼리\s*얼굴|코끼리\s*얼굴.{0,70}시바)/},
  {label:"무교 설명의 과도한 일반화 가능성",re:/무교.{0,80}(?:내가\s*신이\s*되|내\s*인생을\s*내\s*마음대로)/},
  {label:"다신 존재 표현의 신학적 오해 가능성",re:/(?:정말\s*)?많은\s*신들이\s*있었/},
  {label:"고대 종교 신명·배경 사실확인",re:/(?:뱀신|단무스|담무스|메니|몰렉)/},
  {label:"전사 오류 가능성",re:/(?:다른\s*신.{0,20}주지\s*말라|우지의\s*의지|지정의를|뚝뚝뚝뚝|억지\s*자신|영\s*평안한|사막에\s*이르게)/}
];
const LAW_CLUSTERS=[{label:"율법·계명",re:/(?:율법|계명|십계명)/},{label:"죄·정죄",re:/(?:죄|정죄)/},{label:"명령·의무",re:/(?:명령|해야\s*합니다|하지\s*말라)/}];
const TEXT_FIDELITY_WARNINGS=[
  {label:"본문 인용·전사 확인",re:/(?:나\s*외에.{0,25}다른\s*신.{0,25}(?:주지|내게\s*주)|다른\s*신.{0,25}내게\s*주지)/},
  {label:"계명 의미 축소 가능성",re:/(?:나\s*(?:빼곤|빼고는|빼고|외에는|외에|밖에는|밖에).{0,24}다른\s*신(?:은|이)?\s*없|세상에\s*존재하는\s*신.{0,36}(?:없|나\s*(?:빼곤|빼고는|빼고)))/}
];

let lastReport="",lastResult=null,lastReviewPacket="";
let semanticWorker=null,semanticReady=false,semanticBusy=false,semanticSeq=0;
const semanticPending=new Map();

function escRe(s){return String(s).replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}
function escapeHtml(s){return String(s||"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]))}
function clamp(n,min,max){return Math.max(min,Math.min(max,n))}
function clipEvidenceSentence(sentence,max=260){
  const s=String(sentence||"").replace(/\s+/g," ").trim();
  if(s.length<=max)return s;
  const head=s.slice(0,max+1),boundary=head.lastIndexOf(" "),cut=boundary>=Math.floor(max*.72)?boundary:max;
  return s.slice(0,cut).trimEnd()+"…";
}
function splitSentences(text){
  return String(text||"").replace(/\r/g," ").replace(/\s+/g," ")
    .replace(/(습니다|입니다|합니다|됩니다|했습니다|하였습니다|되었습니다|있습니다|없습니다|하십시오|하세요|합시다|해요|예요|이에요)(?=\s+)/g,"$1\n")
    .replace(/(한다|된다|하였다|했다|있다|없다|이다|아니다|말한다|뜻한다|보인다)(?=\s+(?:그리고|그러나|하지만|그래서|그러므로|따라서|또한|이제|그런데|여러분|우리는|하나님|예수))/g,"$1\n")
    .split(/\n+|(?<=[.!?。！？])\s+/).map(s=>s.trim()).filter(s=>s.length>8);
}
function isReadableEvidence(sentence){
  const s=String(sentence||"").trim();
  if(s.length<12||s.length>360)return false;
  if((s.match(/[가-힣]/g)||[]).length<8)return false;
  if((s.match(/(?:\b뭐\b|아무튼|어쨌든)/g)||[]).length>=2)return false;
  if(/(?:우지의\s*의지|지정의를|뚝뚝뚝뚝|순식간에\s*우리의\s*눈은)/.test(s))return false;
  return true;
}
function clusteredEvidence(text,defs,max=8,{readableOnly=false}={}){
  const out=[];
  for(const sentence of evidenceUnits(text)){
    if(readableOnly&&!isReadableEvidence(sentence))continue;
    const hits=defs.filter(d=>d.re.test(sentence));
    if(!hits.length)continue;
    out.push({term:hits.map(x=>x.label).join(" · "),cluster:hits.map(x=>x.label),sentence:clipEvidenceSentence(sentence),sourceSentence:sentence});
    if(out.length>=max)break;
  }
  return out;
}
function clusterNames(items){return[...new Set((items||[]).flatMap(x=>x.cluster||[x.term]))]}
function uniqueEvidenceCount(items){return new Set((items||[]).map(x=>x.sentence)).size}
function independentEvidence(items){
  const out=[],seen=new Set();
  for(const item of items||[]){
    const source=item.sourceSentence||item.sentence,normalized=source.replace(/[\s.,!?，。！？]/g,"");
    if(seen.has(normalized)){
      const previous=out.find(x=>(x.sourceSentence||x.sentence).replace(/[\s.,!?，。！？]/g,"")===normalized);
      if(previous){previous.cluster=[...new Set([...previous.cluster,...item.cluster])];previous.term=previous.cluster.join(" · ");}
      continue;
    }
    const tokens=new Set(words(source)),duplicate=out.some(x=>{
      const previous=new Set(words(x.sourceSentence||x.sentence));
      if(tokens.size<7||previous.size<7)return false;
      const sameClusters=(x.cluster||[]).some(c=>(item.cluster||[]).includes(c));
      const overlap=[...tokens].filter(t=>previous.has(t)).length;
      return sameClusters&&overlap/(tokens.size+previous.size-overlap)>.88;
    });
    if(duplicate)continue;
    seen.add(normalized);out.push({...item,cluster:[...item.cluster]});
  }
  return out;
}
function evidenceCountForCluster(items,label){return new Set((items||[]).filter(x=>(x.cluster||[x.term]).includes(label)).map(x=>x.sentence)).size}
function representativeEvidence(items,max=4){
  const out=[],covered=new Set(),concepts=new Set(),sentences=new Set();
  for(const item of items||[]){
    if(sentences.has(item.sentence))continue;
    const fresh=(item.cluster||[item.term]).filter(x=>!covered.has(x));
    const newConcept=item.concept&&!concepts.has(item.concept);
    if(!fresh.length&&!newConcept)continue;
    const labels=fresh.length?fresh:item.cluster;
    out.push({...item,term:labels.join(" · "),cluster:labels});fresh.forEach(x=>covered.add(x));
    if(item.concept)concepts.add(item.concept);sentences.add(item.sentence);
    if(out.length>=max)break;
  }
  return out;
}
function groupedWarnings(items){
  const map=new Map();
  for(const x of items||[])for(const label of x.cluster||[x.term]){
    if(!map.has(label))map.set(label,[]);const rows=map.get(label);
    if(!rows.includes(x.sentence)&&rows.length<3)rows.push(x.sentence);
  }
  return[...map].map(([term,rows])=>({term,cluster:[term],sentence:rows.join(" / ")}));
}
function words(text){
  const stop=new Set(["그리고","그러나","그래서","하지만","우리는","여러분","오늘","본문","하나님","예수님","그리스도","성령님","말씀","것입니다","있습니다","합니다","모든","없는","있는","나는","내가","나의","나에게","같이","함께","하는","한다","하며","하여","해서","되는","되어","됩니다","있다","없다","하지","알지","우리","사람","것이","것은","것을","일을","말을","신이","정말","우리를","우리에게","하나님의","예수","말미암아","그리스도의","그리스도를","뜻대로","앞에","그의","자기의","전에","하늘에","하셨으니","하리로다"]);
  return(text.match(/[가-힣]{2,}|[A-Za-z]{3,}/g)||[]).map(x=>x.toLowerCase()).filter(x=>!stop.has(x)&&x.length>=2);
}
function sharedWords(a,b){
  if(!String(a).trim()||!String(b).trim())return[];const A=new Set(words(a)),f={};
  for(const w of words(b))if(A.has(w))f[w]=(f[w]||0)+1;
  return Object.entries(f).sort((x,y)=>y[1]-x[1]||y[0].length-x[0].length).slice(0,8).map(([w])=>w);
}
function sharedKeyPhrases(a,b){
  if(!String(a).trim()||!String(b).trim())return[];
  const concepts=[["다른 신",/다른\s*신/,/다른\s*신/],["나 외에",/나\s*외/,/나\s*(?:외|빼고)/],["섬기지 말라",/(?:섬기|두지).{0,5}말라/,/(?:섬기|두지).{0,5}말라/],["우상",/우상/,/우상/],["계명",/계명/,/계명/],["언약",/언약/,/언약/],["십자가",/십자가/,/십자가/],["부활",/부활/,/부활/],["믿음",/믿음/,/믿음/],["은혜",/은혜/,/은혜/]];
  const hits=concepts.filter(([,ra,rb])=>ra.test(a)&&rb.test(b)).map(([label])=>label);
  const used=new Set(hits.flatMap(x=>x.split(/\s+/)));return[...new Set([...hits,...sharedWords(a,b).filter(x=>!used.has(x))])].slice(0,8);
}
function preprocessTranscript(raw,preferredSpeaker=""){
  const source=String(raw||"").replace(/\r/g,"");
  const speakerRe=/(?:^|\s)(참석자|화자|발화자|speaker)\s*([A-Za-z0-9가-힣_-]+)\s*(?:\/|:|：)?\s*/gi;
  const hits=[...source.matchAll(speakerRe)];
  const cleanMeta=s=>String(s).replace(/(?:^|\s)\[?(?:\d{1,2}:){1,2}\d{2}\]?\s*(?:\/|-)?\s*/g," ").replace(/\s+/g," ").trim();
  if(!hits.length)return{text:cleanMeta(source),speakerDetected:false,selectedSpeaker:"표기 없음",excludedSpeakers:[],removedMeta:true};
  const buckets={};
  for(let i=0;i<hits.length;i++){
    const label=`${hits[i][1]} ${hits[i][2]}`.replace(/speaker/i,"Speaker");
    const start=hits[i].index+hits[i][0].length,end=i+1<hits.length?hits[i+1].index:source.length,part=cleanMeta(source.slice(start,end));
    if(part)(buckets[label]||(buckets[label]=[])).push(part);
  }
  const ranked=Object.entries(buckets).map(([label,parts])=>({label,parts,length:parts.join(" ").length})).sort((a,b)=>b.length-a.length);
  if(!ranked.length)return{text:cleanMeta(source.replace(speakerRe," ")),speakerDetected:true,selectedSpeaker:"판별 불가",excludedSpeakers:[],removedMeta:true};
  const requested=String(preferredSpeaker||"").trim().toLowerCase();
  const selected=(requested&&ranked.find(x=>x.label.toLowerCase()===requested))||ranked[0];
  return{text:selected.parts.join(" "),speakerDetected:true,selectedSpeaker:selected.label,selectionMode:requested?"직접 지정":"최다 발화량 자동 추정",excludedSpeakers:ranked.filter(x=>x.label!==selected.label).map(x=>x.label),availableSpeakers:ranked.map(x=>x.label),removedMeta:true};
}
function evidencePriority(key,item){
  const clusters=item?.cluster||[item?.term||""];
  if(key==="text_fidelity"){
    const weight={"본문 의미 설명":5,"본문 문맥 연결":4,"핵심 명령 일치":3,"본문 주제 연결":1};
    return clusters.reduce((sum,label)=>sum+(weight[label]||0),0);
  }
  const weight={"십자가·대속":6,"그리스도의 인격":5,"부활":4,"믿음의 권면":5,"본문-적용 연결":5,"죄와 무능":2};
  return clusters.reduce((n,x)=>n+(weight[x]||1),0);
}

function evidenceUnits(text){
  return splitSentences(text).flatMap(sentence=>{
    if(!FACT_CHECK_CLUSTERS.some(d=>d.re.test(sentence)))return[sentence];
    const clauses=sentence.split(/,\s+|;\s+/).map(x=>x.trim()).filter(x=>x.length>8);
    return clauses.length>1?clauses:[sentence];
  });
}
function validChristPerson(sentence){
  const withoutAdoption=sentence.replace(/우리(?:를|에게|가|는)?[^,;.!?]{0,70}(?:하나님의\s*(?:아들|자녀)|양자)[^,;.!?]{0,35}(?:삼|되게|되었|되는)/g,"");
  return /(?:예수|그리스도|그분).{0,180}(?:참\s*하나님|참\s*사람|하나님의\s*아들|육신을\s*입|성육신|신성과\s*인성|중보자)|하나님의\s*아들(?:인|이신)?\s*(?:예수|그리스도)/.test(withoutAdoption);
}
function validHumanSin(sentence){
  const human=/(?:우리|인간|사람|인류|모든\s*후손).{0,65}(?:죄인|죄와\s*허물|무능|스스로\s*구원할\s*수\s*없)|(?:죄인|무능).{0,30}(?:우리|인간|인류)/.test(sentence);
  const christSubject=/^(?:그분|예수(?:님)?|그리스도)(?:께서|는|가|이)|(?:예수|그리스도).{0,70}(?:죄인으로|죄인으로서|심판받)/.test(sentence);
  return human||!christSubject;
}
function filterPositiveLabels(key,items){
  return items.map(item=>{
    const sentence=item.sourceSentence||item.sentence;
    const cluster=item.cluster.filter(label=>{
      if(label==="그리스도의 인격")return validChristPerson(sentence);
      if(label==="죄와 무능")return validHumanSin(sentence);
      return true;
    });
    return {...item,cluster,term:cluster.join(" · ")};
  }).filter(x=>x.cluster.length);
}
function passageProfile(data){
  const scripture=data.passageText||"",reference=data.passageRef||"";
  const isEph1=/(?:에베소서|엡)\s*1(?:\s*[:장]|\s*$)/.test(reference)||/창세\s*전에.{0,80}그리스도\s*안에서/.test(scripture);
  const definitions=[
    {id:"in_christ",name:"그리스도 안에서 받는 은혜",source:/그리스도\s*안에서/,re:/그리스도\s*안에서|그리스도와\s*연합/},
    {id:"election",name:"창세 전의 선택",source:/창세\s*전에.{0,70}택하/,re:/(?:하나님|그분|창세\s*전).{0,90}(?:택하|선택하)/},
    {id:"holiness",name:"선택의 목적과 거룩한 삶",source:/거룩하고\s*흠이\s*없/,re:/(?:택하|선택|예정).{0,100}(?:거룩|흠이\s*없)|(?:거룩|흠이\s*없).{0,100}(?:택하|선택)/},
    {id:"adoption",name:"그리스도로 말미암은 양자 됨",source:/자기의\s*아들|아들들이\s*되게/,re:/(?:우리|하나님|그리스도).{0,160}(?:하나님의\s*(?:아들|자녀)|양자).{0,45}(?:삼|되|하셨)|(?:예수|그리스도).{0,100}자녀/},
    {id:"praise",name:"은혜의 영광을 찬송하는 목적",source:/영광을\s*찬송|찬송하리로다/,re:/(?:은혜|구원|선택|예정|하나님).{0,100}(?:찬송|찬양|영광을\s*돌)|(?:찬송|찬양).{0,100}(?:은혜|구원)/},
    {id:"redemption",name:"피로 이루신 속량과 죄 사함",source:/피로.{0,40}속량|속량.{0,25}죄\s*사함/,re:/(?:예수|그리스도|십자가|피|값).{0,130}(?:속량|죄를\s*용서|죄\s*사함|값을\s*치르|값으로\s*지불)|속량.{0,100}(?:예수|그리스도|피|값)/}
  ];
  const concepts=isEph1?definitions.filter(d=>d.source.test(scripture)):[];
  return {name:concepts.length?"에베소서 1장 본문의 선택·양자·속량과 목적":"입력 본문의 명령·교리·문맥",concepts};
}
function passageConcepts(text,profile){
  const sentences=evidenceUnits(text).filter(s=>isReadableEvidence(s)&&eligiblePositive(s));
  return profile.concepts.map(c=>{
    const matches=sentences.filter(s=>c.re.test(s));
    return {id:c.id,name:c.name,status:matches.length?"요소 확인":"미탐지",evidence:matches.slice(0,2).map(s=>clipEvidenceSentence(s)),description:matches.length?"본문에 대응하는 설명 요소가 확인됩니다. 문맥과 정확성은 별도로 검토합니다.":"규칙에서 직접 설명을 찾지 못했습니다. 실제 미언급·불충분 여부는 전문 확인이 필요합니다."};
  });
}
function findApplicationBridge(text,profile){
  const sentences=splitSentences(text),isAdoption=profile.concepts.some(x=>x.id==="adoption");
  for(let i=0;i<sentences.length;i++){
    const anchor=sentences[i];
    if(!eligiblePositive(anchor)||!isReadableEvidence(anchor))continue;
    const adoption=/(?:하나님|예수|그리스도).{0,170}(?:아들|자녀|양자).{0,40}(?:삼|되)/.test(anchor)&&/(?:우리|여러분)/.test(anchor);
    const savingAct=/(?:하나님|예수|그리스도).{0,120}(?:구원하|용서하|속량하|은혜를\s*주)/.test(anchor);
    if(!adoption&&!savingAct)continue;
    for(let j=i+1;j<Math.min(i+9,sentences.length);j++){
      const application=sentences[j];
      if(!eligiblePositive(application)||!isReadableEvidence(application))continue;
      const identityResponse=adoption&&isAdoption&&/(?:자녀|아들|왕자|공주).{0,90}(?:맞게\s*살|다운\s*(?:행동|행실|삶)|맞는\s*행동)/.test(application);
      const graceResponse=/(?:그\s*(?:은혜|사랑|구원)|은혜에\s*대한|구원받은|하나님의\s*자녀).{0,100}(?:순종|회개|살아야|실천|맞서|기도|감사)/.test(application);
      if(identityResponse||graceResponse)return {status:"충분",evidence:[anchor,application],sentences:sentences.slice(i,j+1),description:"구원·자녀 됨의 설명에서 그에 맞는 삶의 권면으로 이어지는 기본 흐름이 확인됩니다. 적용의 구체성과 목회적 적절성은 별도로 검토합니다."};
    }
  }
  return null;
}

function passageEvidence(text,overlaps,passageText="",profile={concepts:[]}){
  const out=[];
  for(const concept of profile.concepts){
    for(const sentence of evidenceUnits(text).filter(s=>eligiblePositive(s)&&isReadableEvidence(s)&&concept.re.test(s))){
      out.push({term:"본문 주제 연결",cluster:["본문 주제 연결"],sentence:clipEvidenceSentence(sentence),sourceSentence:sentence,concept:concept.name});
    }
  }
  if(!overlaps.length)return independentEvidence(out);
  const adamPassage=/아담/.test(passageText)&&/(?:모형|정죄|의롭다)/.test(passageText);

  for(const sentence of splitSentences(text)){
    if(isTopicIntroduction(sentence)||!isReadableEvidence(sentence)||FACT_CHECK_CLUSTERS.some(x=>x.re.test(sentence))||TEXT_FIDELITY_WARNINGS.some(x=>x.re.test(sentence)))continue;
    const matched=overlaps.filter(label=>label==="다른 신"?/다른\s*신/.test(sentence):label==="나 외에"?/나\s*(?:외|빼고)/.test(sentence):label==="섬기지 말라"?/(?:섬기|두지).{0,8}말라/.test(sentence):label.length>=3&&sentence.includes(label));
    const argument=adamPassage&&/(?:아담.{0,100}(?:대표|모형|정죄)|(?:그리스도|예수).{0,100}(?:대표|의의\s*선물)|(?:의롭다\s*하심|칭의).{0,100}(?:선언|은혜|정죄|믿음)|(?:은혜|믿음|정죄).{0,100}(?:의롭다\s*하심|칭의))/.test(sentence);
    const substantive=matched.filter(x=>!["하나님의","예수","그리스도를","그리스도의","말미암아","사람에게","죄를","죄가"].includes(x));
    const strongMatch=substantive.some(label=>["다른 신","나 외에","섬기지 말라","우상","계명","언약","십자가","부활","믿음","은혜"].includes(label));
    const scriptureFrame=/(?:본문|성경|구절|말씀|계명|명령|하나님께서|여호와께서|뜻|의미)/.test(sentence);
    if(!argument&&(!substantive.length||(!scriptureFrame&&!(strongMatch&&substantive.length>=2))))continue;
    const cluster=argument?["본문 의미 설명","본문 문맥 연결"]:[];
    if(scriptureFrame&&/(?:다른\s*신|나\s*(?:외|빼고)).{0,35}(?:말라|섬기지|두지)|(?:말라|섬기지|두지).{0,35}다른\s*신/.test(sentence))cluster.push("핵심 명령 일치");
    if(/(?:뜻|의미|근간|기본|가르치|보여\s*주|말씀하신\s*이유)/.test(sentence))cluster.push("본문 의미 설명");
    if(/(?:십계명|첫째\s*계명|1계명|출애굽|언약|이스라엘|시내산)/.test(sentence))cluster.push("본문 문맥 연결");
    if(!cluster.length&&scriptureFrame)cluster.push("본문 주제 연결");
    if(!cluster.length)continue;
    out.push({term:cluster.join(" · "),cluster:[...new Set(cluster)],sentence:clipEvidenceSentence(sentence)});
  }
  out.sort((a,b)=>evidencePriority("text_fidelity",b)-evidencePriority("text_fidelity",a));
  return independentEvidence(out).sort((a,b)=>evidencePriority("text_fidelity",b)-evidencePriority("text_fidelity",a));
}
function isTopicIntroduction(sentence){
  return /(?:테마|주제|단원|다룰|배울|살펴볼)/.test(sentence)&&!/(?:구원하|구원받|구출하|용서하|의롭다|죄인이|은혜로|믿음으로|십자가.{0,80}(?:죽|대속|죄|못\s*박))/.test(sentence);
}
function eligiblePositive(sentence){return !isTopicIntroduction(sentence)&&!FACT_CHECK_CLUSTERS.some(d=>d.re.test(sentence));}
function firstSentence(sentences,re){return sentences.find(s=>!isTopicIntroduction(s)&&re.test(s))||""}
function relationStatus(count,required=3){return count>=required?"충분":count?"부분":"미탐지"}
function analyzeRelationships(text,currentShared,bridge=null){
  const sentences=evidenceUnits(text).filter(s=>!FACT_CHECK_CLUSTERS.some(d=>d.re.test(s))),out=[];
  const sin=firstSentence(sentences,/(?:죄인|죄와\s*허물|죄가|죄를|무능|스스로\s*구원할\s*수\s*없)/);
  const christ=firstSentence(sentences,/(?:예수|그리스도).{0,80}(?:십자가|대속|대신\s*죽|부활)|(?:십자가|대속|부활).{0,60}(?:예수|그리스도)/);
  const grace=firstSentence(sentences,/(?:은혜로|오직\s*은혜|값없이|거저|은혜.{0,80}(?:구출|구원|택한))|(?:하나님|그리스도).{0,100}(?:선물|공로\s*없이)/);
  const faith=firstSentence(sentences,/(?:믿음으로|오직\s*믿음)|(?:예수|그리스도|복음).{0,100}(?:믿|신뢰)|(?:믿|신뢰).{0,100}(?:예수|그리스도|복음)/);
  const moralRisk=firstSentence(sentences,/(?:착하게|열심히|성공)\s*(?:살면|하면)\s*(?:구원|하나님의\s*사랑)|구원받기\s*위해\s*(?:순종|봉사|헌금)/);
  const gospelCount=[sin,christ,grace,faith].filter(Boolean).length;
  out.push({id:"gospel_arc",name:"죄–그리스도–은혜–믿음 연결",targets:["gospel","christocentric","reformed"],status:moralRisk?"위험":relationStatus(gospelCount,4),evidence:[moralRisk,sin,christ,grace,faith].filter(Boolean).slice(0,5),description:moralRisk?"행위나 노력을 구원·사랑의 조건으로 오해할 수 있는 표현이 탐지되었습니다.":gospelCount===4?"죄와 인간의 필요, 그리스도의 사역, 은혜·믿음의 응답이 서로 연결됩니다.":gospelCount?"복음 요소는 있으나 죄–그리스도–은혜·믿음의 전체 연결이 충분히 드러나지 않습니다.":"복음의 핵심 관계를 직접 보여 주는 문장이 탐지되지 않았습니다."});

  const law=firstSentence(sentences,/(?:율법|십계명|계명|하나님의\s*법|법을\s*어|정죄|죄를\s*드러)/),gospel=firstSentence(sentences,/(?:복음|십자가|부활|은혜|믿음으로)/);
  const lawFunction=firstSentence(sentences,/(?:법|율법|계명).{0,100}(?:어긴|형벌|처벌|정죄|죽음|벌|죄를\s*드러)|(?:죄).{0,100}(?:대가|심판|형벌|처벌|정죄)/);
  const substitute=firstSentence(sentences,/(?:예수|그리스도).{0,140}(?:우리의\s*죄를\s*위해서|대신|우리를\s*위해서|우리를\s*위해).{0,160}(?:십자가|죽|고난)|(?:우리의\s*죄를\s*위해서|대신).{0,100}(?:예수|그리스도).{0,100}(?:십자가|죽)/);
  const functionalArc=lawFunction&&substitute&&(grace||faith);
  const lawRelated=firstSentence(sentences,/(?:율법|계명).{0,140}(?:복음|그리스도|은혜)|(?:복음|그리스도|은혜).{0,140}(?:율법|계명)/);
  const lawRisk=firstSentence(sentences,/(?:순종해야\s*사랑받|구원받기\s*위해\s*순종|복\s*받으려면.{0,30}(?:순종|헌금|봉사))/);
  out.push({id:"law_gospel_relation",name:"율법과 복음의 구분·연결",targets:["law_gospel","gospel","reformed"],status:lawRisk?"위험":lawRelated||functionalArc?"충분":law&&gospel?"부분":"미탐지",evidence:[lawRisk,lawRelated,...(functionalArc?[lawFunction,substitute,grace||faith]:[law,gospel])].filter(Boolean).slice(0,3),description:lawRisk?"순종을 은혜나 구원의 조건으로 오해할 수 있는 표현이 탐지되었습니다.":lawRelated||functionalArc?"죄·형벌에서 그리스도의 대속과 믿음으로 이어지는 기본 기능 관계가 확인됩니다. 칭의와 의의 선물 설명은 별도로 검토합니다.":law&&gospel?"율법 요소와 복음 요소는 각각 있으나 둘의 기능적 관계가 직접 설명되지 않습니다.":"율법과 복음의 관계를 판단할 직접 문장이 적습니다."});

  const justify=firstSentence(sentences,/(?:칭의|의롭다\s*하심|믿음으로\s*의롭)/),sanctify=firstSentence(sentences,/(?:성화|거룩하게|순종의\s*열매)/);
  const jsRelated=firstSentence(sentences,/(?:칭의|의롭다\s*하심).{0,140}(?:성화|거룩|순종)|(?:성화|거룩|순종).{0,140}(?:칭의|의롭다\s*하심)/);
  const jsRisk=firstSentence(sentences,/(?:행위|순종)로\s*(?:의롭|칭의)|성화가\s*구원의\s*근거/);
  out.push({id:"justification_sanctification",name:"칭의와 성화의 구별",targets:["reformed","law_gospel","application"],status:jsRisk?"위험":jsRelated?"충분":justify||sanctify?"부분":"미탐지",evidence:[jsRelated,justify,sanctify,jsRisk].filter(Boolean).slice(0,3),description:jsRisk?"행위·성화를 칭의의 근거로 오해할 수 있는 표현이 탐지되었습니다.":jsRelated?"칭의와 성화 또는 믿음과 순종의 관계를 구별하여 설명합니다.":justify||sanctify?"관련 요소는 있으나 칭의와 성화의 구별을 직접 확인하기 어렵습니다.":"칭의와 성화의 관계는 이번 설교의 직접 평가 근거가 부족합니다."});

  const justificationExplanation=firstSentence(sentences,/(?:칭의|의롭다\s*하심).{0,120}(?:믿음|은혜|선언|그리스도|의의\s*선물)|(?:그리스도|믿음|은혜).{0,120}(?:의롭다\s*하심|칭의)/);
  out.push({id:"justification",name:"정죄와 칭의·의의 선물",targets:["reformed","exegesis","text_fidelity"],status:justificationExplanation?"충분":justify?"부분":"미탐지",evidence:[justificationExplanation,justify].filter(Boolean),description:justificationExplanation?"정죄와 구별되는 칭의를 은혜·믿음 또는 그리스도의 사역과 연결한 기본 설명이 확인됩니다.":justify?"칭의 표현이 확인됩니다. 정죄에서 의롭다 하심으로의 전환과 그 근거를 문맥에서 검토해야 합니다.":"정죄와 대조되는 의롭다 하심·의의 선물 설명이 직접 확인되지 않습니다. 이는 교리 오류 확정이 아닙니다."});
  const adam=firstSentence(sentences,/아담.{0,100}(?:대표|모형|정죄|전가)/),christHead=firstSentence(sentences,/(?:그리스도|예수).{0,100}(?:대표|의롭|의의\s*선물|새\s*아담)/);
  out.push({id:"adam_christ",name:"아담–그리스도의 대표성과 정죄–생명 대조",targets:["text_fidelity","exegesis","reformed","christocentric"],status:adam&&christHead?"충분":adam||christHead?"부분":"미탐지",evidence:[adam,christHead].filter(Boolean),description:adam&&christHead?"아담과 그리스도의 대표성 대조가 기본 확인됩니다.":"원죄·구원 주제와 별도로 아담과 그리스도의 대표성 및 정죄–생명 대조를 보완해야 합니다. 미탐지는 오류 확정이 아닙니다."});
  const oneGod=firstSentence(sentences,/(?:성부.{0,50}성자.{0,50}성령.{0,40}(?:한|하나)|삼위.{0,20}한\s*하나님)/),distinct=firstSentence(sentences,/(?:성부.{0,100}(?:보내|뜻).{0,100}성자.{0,100}(?:성취|대속).{0,100}성령.{0,100}(?:적용|내주)|성부.{0,80}성자.{0,80}성령.{0,80}(?:구별|위격))/);
  const triRisk=firstSentence(sentences,/(?:삼위일체는\s*세\s*하나님|성부가\s*성자가\s*되|성자가\s*성령이\s*되)/);
  out.push({id:"trinity_balance",name:"삼위일체의 하나됨과 위격 구별",targets:["trinitarian","reformed"],status:triRisk?"위험":oneGod?"충분":distinct?"부분":"미탐지",evidence:[oneGod,distinct,triRisk].filter(Boolean),description:triRisk?"삼위일체의 하나됨과 위격 구별을 훼손할 수 있는 표현이 탐지되었습니다.":oneGod?"성부·성자·성령을 이름으로 구별하고 한 하나님으로 고백하는 기본 관계가 확인됩니다. 각 위격의 사역을 상세히 설명하는 문맥은 아닙니다.":distinct?"위격의 구별·사역은 언급되지만 한 하나님 고백을 같은 문맥에서 확인하기 어렵습니다.":"삼위일체는 이번 설교의 직접 평가 근거가 부족합니다."});

  const covenantMarker=firstSentence(sentences,/(?:언약|언약\s*백성|출애굽|애굽.{0,80}(?:인도|구원|건져)|종\s*되었던\s*집)/);
  const commandMarker=firstSentence(sentences,/(?:율법|십계명|계명|다른\s*신.{0,40}(?:말라|섬기지|두지))/);
  const covenantCommand=firstSentence(sentences,/(?:애굽|종\s*되었던\s*집|구원|구속|은혜|언약).{0,140}(?:계명|십계명|명령|순종|다른\s*신)|(?:계명|십계명|명령|순종).{0,140}(?:구원|구속|은혜|언약)/);
  out.push({id:"covenant_command",name:"언약적 구원과 계명의 관계",targets:["reformed","law_gospel","exegesis","text_fidelity"],status:covenantCommand?"충분":covenantMarker&&commandMarker?"부분":"미탐지",evidence:[covenantCommand,covenantMarker,commandMarker].filter(Boolean).slice(0,3),penalizeMissing:false,description:covenantCommand?"하나님의 선행하는 구원과 언약 백성에게 주어진 계명·순종이 한 흐름으로 연결됩니다.":covenantMarker&&commandMarker?"언약적 구원과 계명 요소는 있으나 은혜에 대한 응답으로서의 순종 관계가 직접 연결되지 않습니다.":"계명보다 앞선 하나님의 구원과 언약 백성의 순종 관계가 직접 확인되지 않습니다."});

  const fulfillment=firstSentence(sentences,/(?:언약|약속|구속사|율법|계명).{0,140}(?:그리스도|예수).{0,80}(?:성취|완성|순종|구속)|(?:그리스도|예수).{0,140}(?:언약|약속|구속사|율법|계명).{0,80}(?:성취|완성|순종|구속)/);
  const christElement=firstSentence(sentences,/(?:예수|그리스도).{0,100}(?:십자가|대속|대신\s*죽|부활|순종|성취)/);
  out.push({id:"christ_fulfillment",name:"그리스도의 언약·구속사적 성취",targets:["christocentric","reformed","exegesis"],status:fulfillment?"충분":christElement||covenantMarker?"부분":"미탐지",evidence:[fulfillment,christElement,covenantMarker].filter(Boolean).slice(0,3),penalizeMissing:false,description:fulfillment?"언약·계명과 그리스도의 순종·구속·성취가 직접 연결됩니다.":christElement||covenantMarker?"그리스도 또는 언약 요소는 있으나 성취 관계가 직접 연결되지 않습니다.":"그리스도의 언약·구속사적 성취는 이번 설교에서 직접 확인되지 않습니다."});

  const meaning=firstSentence(sentences,/(?:뜻|의미|근간|가르치|보여\s*주|본문).{0,100}(?:그러므로|따라서|그렇기\s*때문에)/),life=firstSentence(sentences,/(?:그러므로|따라서|그렇기\s*때문에).{0,140}(?:오늘|우리|일상|회개|순종|기도)/);
  const textCount=currentShared.length?1:0;
  out.push({id:"text_application",name:"본문 설명에서 적용으로의 연결",targets:["text_fidelity","application","structure"],status:bridge?"충분":(meaning||life)&&textCount?"부분":meaning||life||textCount?"부분":"미탐지",evidence:bridge?bridge.evidence:[meaning,life].filter(Boolean),description:bridge?bridge.description:(meaning||life)&&textCount?"본문 핵심과 적용을 연결하는 흐름이 확인됩니다.":meaning||life||textCount?"본문 주제 또는 적용은 확인되지만 둘의 논리적 연결은 더 분명하게 제시할 필요가 있습니다.":"본문 설명에서 적용으로 이어지는 직접 연결을 확인하기 어렵습니다."});
  return out.map(x=>({...x,evidence:[...new Set(x.evidence.map(s=>clipEvidenceSentence(s,220)))]}));
}
function assignRelationshipRelevance(relationships,data){
  const topic=`${data.title||""} ${data.passageRef||""} ${data.passageText||""} ${data.sermonType||""}`;
  const relevance={
    gospel_arc:"핵심",
    justification:/(?:칭의|의롭다\s*하심|의의\s*선물)/.test(topic)?"핵심":"보조",
    adam_christ:/(?:아담.{0,300}(?:모형|정죄)|롬\s*5|로마서\s*5)/.test(topic)?"핵심":"보조",
    law_gospel_relation:/(?:율법|계명|십계명|죄|명령|순종|우상|다른\s*신)/.test(topic)?"핵심":"관련",
    justification_sanctification:/(?:칭의와\s*성화|성화|거룩하게\s*하심|구원의\s*서정|믿음과\s*행위)/.test(topic)?"핵심":"보조",
    trinity_balance:/(?:삼위|성부|성자|성령|위격)/.test(topic)?"핵심":"보조",
    covenant_command:/(?:율법|계명|십계명|출애굽|시내산|이스라엘|우상|다른\s*신)/.test(topic)?"핵심":/(?:언약|약속|구속사)/.test(topic)?"관련":"보조",
    christ_fulfillment:/(?:언약|약속|구속사|율법|계명|십계명|우상|다른\s*신)/.test(topic)?"관련":"보조",
    text_application:"핵심"
  };
  return relationships.map(x=>{
    const importance=relevance[x.id]||"관련";
    let description=x.description;
    if(importance==="보조"&&["부분","미탐지"].includes(x.status))description="이번 본문의 필수 보완 항목으로 요구하지 않습니다. "+(x.evidence.length?"관련 요소의 인용은 참고용이며 관계 전체의 설명 여부는 확인되지 않았습니다.":"직접 관계 근거가 탐지되지 않았습니다.");
    else if(x.status==="미탐지")description="규칙에서 직접 관계 근거를 찾지 못했습니다. 실제 설명의 유무·충분성은 전문 확인이 필요하며 미탐지로 감점하지 않습니다.";
    else if(x.status==="부분")description="관련 요소는 확인되지만 관계 전체의 설명은 규칙으로 확정하지 못했습니다. 실제 불충분 여부는 인용의 앞뒤 문맥에서 확인해야 합니다.";
    return {...x,relevance:importance,description};
  });
}
function relationImpact(key,relations){
  return clamp(relations.filter(x=>x.targets.includes(key)&&(x.relevance!=="보조"||x.status==="위험")).reduce((n,x)=>n+(x.status==="충분"?3:x.status==="부분"?1:x.status==="위험"?-9:0),0),-14,7);
}
function scoreStatusFor(key,positive,negative,relations,extra={}){
  const clusters=clusterNames([...positive,...negative]),unique=uniqueEvidenceCount([...positive,...negative]);
  const rel=relations.filter(x=>x.targets.includes(key)&&(x.relevance!=="보조"||x.status==="위험"));
  if(negative.length||rel.some(x=>x.status==="위험"))return"rated";
  if(key==="text_fidelity")return unique>=2&&clusters.includes("본문 의미 설명")?"rated":"estimated";
  if(key==="gospel"||key==="christocentric")return rel.some(x=>x.id==="gospel_arc"&&x.status==="충분")&&unique>=2?"rated":clusters.length?"estimated":"estimated";
  if(key==="reformed")return rel.filter(x=>x.status==="충분").length>=2?"rated":unique>=2&&clusters.length>=2?"rated":"estimated";
  if(key==="trinitarian")return rel.some(x=>x.id==="trinity_balance"&&x.status==="충분")?"rated":"estimated";
  if(key==="law_gospel")return rel.some(x=>x.id==="law_gospel_relation"&&x.status==="충분")?"rated":"estimated";
  if(key==="application")return extra.hasAction&&(extra.hasConnector||extra.hasAudienceLife)?"rated":"estimated";
  if(key==="structure")return clusters.length>=2?"rated":"estimated";
  return unique>=2&&clusters.length>=2?"rated":"estimated";
}
function limitedBase(key){return({text_fidelity:62,exegesis:62,gospel:62,reformed:65,christocentric:62,trinitarian:65,law_gospel:62,application:63,pastoral:65,structure:62})[key]||62}
function ruleAnalyze(data){
  const text=data.sermonText,currentShared=sharedKeyPhrases(data.passageText,text),profile=passageProfile(data),bridge=findApplicationBridge(text,profile),relationships=assignRelationshipRelevance(analyzeRelationships(text,currentShared,bridge),data),scores={},coreConcepts=passageConcepts(text,profile);
  const factWarnings=groupedWarnings(clusteredEvidence(text,FACT_CHECK_CLUSTERS,Infinity));
  const fillerEvidence=clusteredEvidence(text,[{label:"군더더기 연결어",re:/(?:아무튼|어쨌든|뭐였지)/}],8),fillerWarnings=groupedWarnings(fillerEvidence);
  const gospelEvidence=filterPositiveLabels("gospel",clusteredEvidence(text,signalMap.gospel.pos,Infinity,{readableOnly:true}).filter(x=>eligiblePositive(x.sentence))).sort((a,b)=>evidencePriority("gospel",b)-evidencePriority("gospel",a));
  for(const[key,name,weight]of RUBRIC){
    let positive=[],negative=[],allPositive=[],allNegative=[],extra={},expressionCautions=[];
    if(key==="text_fidelity"){
      positive=passageEvidence(text,currentShared,data.passageText,profile);
      negative=clusteredEvidence(text,TEXT_FIDELITY_WARNINGS,4);
    }
    else if(key==="law_gospel"){
      const law=clusteredEvidence(text,LAW_CLUSTERS,Infinity,{readableOnly:true}).filter(x=>eligiblePositive(x.sentence)),gospel=gospelEvidence;
      positive=[...law,...gospel].filter((x,i,a)=>a.findIndex(y=>y.sentence===x.sentence)===i);
      negative=clusteredEvidence(text,[{label:"율법주의적 조건",re:/(?:순종해야\s*사랑받|구원받기\s*위해\s*순종|복\s*받으려면)/}],5);
    }else{
      const sig=signalMap[key];
      const rawPositive=filterPositiveLabels(key,clusteredEvidence(text,sig.pos,Infinity,{readableOnly:true}).filter(x=>eligiblePositive(x.sentence)));
      rawPositive.sort((a,b)=>evidencePriority(key,b)-evidencePriority(key,a));
      if(key==="application")rawPositive.sort((a,b)=>(b.cluster?.length||0)-(a.cluster?.length||0));
      positive=rawPositive;negative=clusteredEvidence(text,sig.neg,Infinity);
      if(bridge&&["application","structure"].includes(key)){
        for(const sentence of bridge.evidence)positive.push({term:key==="application"?"본문-적용 연결":"구원 설명에서 권면으로의 전개",cluster:[key==="application"?"본문-적용 연결":"구원 설명에서 권면으로의 전개"],sentence:clipEvidenceSentence(sentence),sourceSentence:sentence});
      }
      if(key==="application")extra={hasConnector:clusterNames(positive).includes("본문-적용 연결"),hasAudienceLife:clusterNames(positive).includes("청중의 삶"),hasAction:clusterNames(positive).some(x=>["회개","순종","기도","구체적 실천","믿음의 권면","죄에 맞서는 권면","자녀다운 삶의 권면"].includes(x))};
      if(key==="structure"){
        expressionCautions=fillerWarnings;
        extra={fillerHitCount:uniqueEvidenceCount(fillerEvidence)};
      }
    }
    allPositive=independentEvidence(positive);allNegative=independentEvidence(negative);
    const clusters=clusterNames([...allPositive,...allNegative]),evidenceCount=uniqueEvidenceCount([...allPositive,...allNegative]),positiveEvidenceCount=uniqueEvidenceCount(allPositive);
    const negativeClusterCount=clusterNames(negative).length,negativeEvidenceCount=uniqueEvidenceCount(negative);
    const textReductionCount=key==="text_fidelity"?evidenceCountForCluster(negative,"계명 의미 축소 가능성"):0;
    const textQuotationCount=key==="text_fidelity"?evidenceCountForCluster(negative,"본문 인용·전사 확인"):0;
    const unavailable=key==="text_fidelity"&&!String(data.passageText||"").trim();
    const deferred=!unavailable&&!positive.length&&!negative.length;
    const notApplicable=key==="trinitarian"&&!positive.length&&!negative.length&&relationships.find(x=>x.id==="trinity_balance")?.relevance==="보조";
    const status=notApplicable?"not_applicable":unavailable?"unavailable":deferred?"deferred":scoreStatusFor(key,allPositive,allNegative,relationships,extra),rated=status==="rated";
    const negativePenalty=key==="text_fidelity"?Math.min(negativeClusterCount*6,18):Math.min(negativeClusterCount*9,27);
    let score=unavailable||notApplicable||deferred?null:(rated?66:limitedBase(key))+Math.min(clusters.length*4,16)-negativePenalty+relationImpact(key,relationships);
    if(key==="reformed"&&!positive.length&&!negative.length&&!unavailable&&!deferred){
      score=68;
      for(const rel of relationships.filter(x=>x.targets.includes("reformed")&&x.relevance!=="보조")){
        if(rel.status==="충분")score+=2;
        else if(rel.status==="부분")score-=rel.relevance==="핵심"?2:1;
        else if(rel.status==="위험")score-=10;
        else if(rel.penalizeMissing!==false)score-=rel.relevance==="핵심"?3:1;
      }
    }
    if(key==="text_fidelity"&&rated){
      const hasMeaning=clusters.includes("본문 의미 설명"),hasContext=clusters.includes("본문 문맥 연결");
      score=Math.min(score+Math.min(currentShared.length*2,8),hasMeaning&&hasContext&&positiveEvidenceCount>=3?86:hasMeaning?80:74);
    }
    if(key==="text_fidelity"&&!rated&&!unavailable&&!deferred)score=Math.min(score+Math.min(currentShared.length,4),74);
    if(key==="application"&&rated&&evidenceCount<2)score=Math.min(score,72);
    const gospelArc=relationships.find(x=>x.id==="gospel_arc");
    if(key==="gospel"&&score!==null&&gospelArc?.status!=="충분")score=Math.min(score,gospelArc?.status==="부분"?68:62);
    if(key==="trinitarian"&&score!==null&&!notApplicable&&!relationships.some(x=>x.id==="trinity_balance"&&x.status==="충분"))score=Math.min(score,68);
    if(key==="law_gospel"&&score!==null&&!relationships.some(x=>x.id==="law_gospel_relation"&&x.status==="충분"))score=Math.min(score,64);
    if(key==="text_fidelity"&&textReductionCount>1)score-=Math.min((textReductionCount-1)*2,6);
    if(key==="pastoral"&&negativeEvidenceCount>negativeClusterCount)score-=Math.min((negativeEvidenceCount-negativeClusterCount)*3,9);
    if(key==="structure"&&score!==null)score-=Math.min(Math.floor(Number(extra.fillerHitCount||0)/3),3);
    score=score===null?null:clamp(Math.round(score),42,90);
    const relevantRelations=relationships.filter(x=>x.targets.includes(key)&&(x.relevance!=="보조"||x.status==="위험")),basis=[];
    if(notApplicable)basis.push("보조 항목 직접 근거 없음 — 점수·총점 가중치에서 제외; 미언급 감점 없음");
    else if(deferred)basis.push("직접 근거 미탐지 — 실제 설명 부족으로 단정하지 않고 점수·총점 가중치에서 제외");
    else if(unavailable)basis.push("오늘 본문 내용이 없어 본문 충실성만 평가 불가");
    else if(rated)basis.push(`직접 근거 ${evidenceCount}개와 신학 관계 검증을 점수에 반영`);
    else if(evidenceCount)basis.push(`직접 근거 ${evidenceCount}개는 확인했으나 관계·독립 근거가 제한되어 잠정 평가`);
    else if(key==="reformed")basis.push("명시적인 개혁신학 충돌 여부와 설교 주제상 핵심 관계의 완결성을 구분하여 잠정 평가");
    else basis.push("직접 표현이 적어 중립 기준과 신학 관계 탐지 결과로 잠정 평가");
    if(key==="trinitarian"&&score!==null&&!notApplicable&&!relationships.some(x=>x.id==="trinity_balance"&&x.status==="충분"))basis.push("관계 전체가 확인되지 않아 잠정 평가 — 미언급·교리 오류 확정 아님");
    if(key==="trinitarian"&&relationships.some(x=>x.id==="trinity_balance"&&x.status==="충분"))basis.push("세 위격과 한 하나님을 함께 고백하는 기본 관계 확인");
    if(key==="gospel"&&score!==null&&gospelArc?.status!=="충분")basis.push(`죄–그리스도–은혜–믿음 관계 ${gospelArc?.status==="부분"?"부분 확인으로 68점":"미탐지로 62점"} 상한`);
    if(key==="law_gospel"&&score!==null&&!relationships.some(x=>x.id==="law_gospel_relation"&&x.status==="충분"))basis.push("관계 전체가 확인되지 않아 잠정 평가 — 교리 오류·설명 부족 확정 아님");
    if(key==="text_fidelity"&&textReductionCount>1)basis.push(`계명 의미 축소 표현이 ${textReductionCount}개 문장에서 반복되어 제한 추가 감점`);
    if(key==="text_fidelity"&&textQuotationCount)basis.push(`본문 인용·전사 확인 ${textQuotationCount}개 문장 별도 반영`);
    if(key==="pastoral"&&negativeEvidenceCount>negativeClusterCount)basis.push(`같은 목회 위험이 ${negativeEvidenceCount}개 문장에서 반복되어 추가 감점`);
    if(key==="structure"&&extra.fillerHitCount)basis.push(`군더더기 연결어 ${extra.fillerHitCount}개는 구조 붕괴 근거와 분리하여 표현상 유창성에만 경미하게 반영`);
    positive=representativeEvidence(allPositive,4);negative=representativeEvidence(allNegative,4);
    basis.push(`평가용 독립 문장 ${evidenceCount}개 · 보고서 대표 인용 ${uniqueEvidenceCount([...positive,...negative])}개`);
    const confidence=notApplicable?"평가 제외":deferred?"평가 보류":unavailable?"평가 불가":rated?(evidenceCount>=3?"보통":"낮음"):(evidenceCount?"낮음":"매우 낮음");
    scores[key]={key,name,weight,score,status,evidenceCount,allPositive,allNegative,displayEvidenceCount:uniqueEvidenceCount([...positive,...negative]),clusterCount:clusters.length,confidence,positive,negative,expressionCautions,semanticEvidence:[],scoreBasisNotes:basis,relevantRelations};
  }
  const available=RUBRIC.filter(([k])=>scores[k].score!==null),availableWeight=available.reduce((s,[,,w])=>s+w,0);
  const total=availableWeight?Math.round(available.reduce((s,[k,,w])=>s+scores[k].score*w,0)/availableWeight):null;
  const ratedWeight=RUBRIC.filter(([k])=>scores[k].status==="rated").reduce((s,[,,w])=>s+w,0),riskCount=relationships.filter(x=>x.status==="위험").length;
  let verdict=total===null?"판정 불가":total>=80&&!riskCount&&!factWarnings.length?"사용 가능":total>=64?"수정 후 사용":"전면 재검토 권고";
  if(verdict==="사용 가능"&&(riskCount||factWarnings.length))verdict="수정 후 사용";
  const wc=text.split(/\s+/).filter(Boolean).length;
  return{scores,total,verdict,profileName:profile.name,coreConcepts,availableWeight,coverage:ratedWeight,estimatedWeight:availableWeight-ratedWeight,scoreStatus:availableWeight<100||factWarnings.length?"평가 가능 항목의 잠정 점수":ratedWeight>=70?"근거 충분":ratedWeight>=45?"근거 혼합":"제한 근거 잠정 점수",relationships,factWarnings,fillerWarnings,currentShared,previousShared:(data.previousText||"").trim()?sharedKeyPhrases(data.previousText,text):[],previousStatus:(data.previousText||"").trim()?"입력됨":"미입력 — 비교 생략",estimatedMinutes:Math.max(1,Math.round(wc/135)),wordCount:wc,sentenceCount:splitSentences(text).length,semanticUsed:false,semanticSummary:null};
}
function applySemanticFindings(rule,result){
  const out=structuredClone(rule),accepted=[],usedKeys=new Set();
  const ranked=[...(result?.matches||[])].sort((a,b)=>Number(b.score)-Number(a.score));
  for(const m of ranked){
    if(accepted.length>=4||usedKeys.has(m.key)||!out.scores[m.key]||Number(m.score)<.70)continue;
    const sentence=clipEvidenceSentence(m.text,220),cue=SEMANTIC_CUES[m.key];
    if(!cue||!cue.test(sentence))continue;
    const row=out.scores[m.key],direct=[...row.positive,...row.negative].some(x=>x.sentence===sentence);
    if(direct)continue;
    const item={score:Number(m.score),sentence};
    row.semanticEvidence=[item];usedKeys.add(m.key);accepted.push({key:m.key,...item});
  }
  out.semanticUsed=true;out.semanticSummary={model:SEMANTIC_MODEL,candidateCount:result?.candidateCount||0,acceptedCount:accepted.length,matches:accepted};
  return out;
}
function deviceInfo(){
  const ua=navigator.userAgent||"",ipadDesktop=navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1,mobile=/Android|iPhone|iPad|iPod/i.test(ua)||ipadDesktop;
  return{mobile,ipad:ipadDesktop||/iPad/i.test(ua),limit:mobile?12:24};
}
function semanticCandidates(text,limit=deviceInfo().limit){
  const theology=/(?:본문|문맥|계명|언약|죄|구원|은혜|믿음|회개|십자가|부활|예수|그리스도|성부|성자|성령|칭의|성화|율법|복음|순종|기도|위로|소망)/;
  const seen=new Set();
  return splitSentences(text).filter(isReadableEvidence).map((s,i)=>({id:`S${i+1}`,text:clipEvidenceSentence(s,240),priority:(theology.test(s)?3:0)+Math.min(s.length/80,2)})).filter(x=>{const key=words(x.text).slice(0,8).join(" ");if(seen.has(key))return false;seen.add(key);return true}).sort((a,b)=>b.priority-a.priority).slice(0,limit).map(({id,text})=>({id,text}));
}
function semanticAnchors(){return Object.entries(SEMANTIC_ANCHORS).flatMap(([key,v])=>[{id:`${key}:positive`,key,kind:"positive",text:v.positive},{id:`${key}:caution`,key,kind:"caution",text:v.caution}])}
function setStatus(text){$("statusBadge").textContent=text}
function showProgress(text,pct=0){$("progressBox").classList.remove("hidden");$("progressText").textContent=text;$("progressBar").style.width=`${clamp(pct,0,100)}%`}
function hideProgress(){$("progressBox").classList.add("hidden")}
function setSemanticBusy(busy){
  semanticBusy=busy;
  for(const id of["semanticCheckBtn","semanticPrepareBtn","semanticAnalyzeBtn"]){if($(id))$(id).disabled=busy}
  if($("semanticStopBtn"))$("semanticStopBtn").disabled=!semanticWorker;
}
function ensureSemanticWorker(){
  if(semanticWorker)return semanticWorker;
  semanticWorker=new Worker("/semantic-worker.js",{type:"module"});
  if($("semanticStopBtn"))$("semanticStopBtn").disabled=false;
  semanticWorker.addEventListener("message",event=>{
    const msg=event.data||{};
    if(msg.type==="progress"){
      const pct=Number.isFinite(msg.progress)?Math.round(msg.progress*100):8;
      showProgress(`검색 기능 준비 · ${msg.text||"파일 확인 중"}`,pct);return;
    }
    const pending=semanticPending.get(msg.requestId);if(!pending)return;
    clearTimeout(pending.timer);semanticPending.delete(msg.requestId);
    if(msg.type==="error")pending.reject(new Error(msg.error||"추가 검토 문장 검색 실패"));else pending.resolve(msg);
  });
  semanticWorker.addEventListener("error",event=>{for(const p of semanticPending.values()){clearTimeout(p.timer);p.reject(new Error(event.message||"검색 기능 오류"))}semanticPending.clear();semanticReady=false});
  return semanticWorker;
}
function semanticRequest(type,payload={},timeoutMs=90000){
  const worker=ensureSemanticWorker(),requestId=`q${++semanticSeq}`;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{semanticPending.delete(requestId);terminateSemanticWorker();reject(new Error("시간 제한을 넘어 검색 기능을 종료했습니다."))},timeoutMs);
    semanticPending.set(requestId,{resolve,reject,timer});worker.postMessage({type,requestId,...payload});
  });
}
async function prepareSemanticModel(){
  if(semanticReady){setStatus("검색 기능 이미 준비됨");return true}
  if(semanticBusy)return false;setSemanticBusy(true);showProgress("추가 검토 문장 검색을 준비하는 중...",2);setStatus("검색 기능 준비 중");
  try{await semanticRequest("init",{},180000);semanticReady=true;showProgress("검색 기능 준비 완료",100);setStatus("추가 검토 문장 검색 준비됨");$("semanticBox").textContent="준비 완료: 기기별 검색 상한 안에서 관련 문장 후보만 확인합니다.";setTimeout(hideProgress,700);return true}
  catch(e){terminateSemanticWorker();hideProgress();setStatus("검색 기능 준비 실패 · 기본 비평 사용 가능");$("semanticBox").textContent=`준비 실패: ${e.message}\n기본 전문 비평은 그대로 사용할 수 있습니다.`;return false}
  finally{setSemanticBusy(false)}
}
function terminateSemanticWorker(){
  if(semanticWorker)semanticWorker.terminate();semanticWorker=null;semanticReady=false;
  for(const p of semanticPending.values()){clearTimeout(p.timer);p.reject(new Error("검색 기능이 종료되었습니다."))}semanticPending.clear();
  if($("semanticBox"))$("semanticBox").textContent="추가 검토 문장 검색을 종료했습니다. 다시 사용할 때 준비 버튼을 누르세요.";
  setStatus("전문 규칙 엔진 준비됨");hideProgress();setSemanticBusy(false);
}
function checkSemanticCompatibility(){
  const d=deviceInfo(),ok=typeof Worker!=="undefined"&&typeof WebAssembly!=="undefined";
  $("semanticBox").textContent=`${d.ipad?"아이패드":d.mobile?"안드로이드·스마트폰":"노트북·컴퓨터"} · 검색 기능 ${ok?"지원":"미지원"}\n비교 문장 상한: ${d.limit}개\n${ok?"추가 검토 문장 검색을 준비할 수 있습니다.":"기본 전문 비평을 사용하세요."}`;
  return ok;
}
async function runSemantic(data){
  if(!semanticReady)throw new Error("검색 기능이 준비되지 않았습니다. 준비 버튼을 먼저 누르세요.");
  const candidates=semanticCandidates(data.sermonText),anchors=semanticAnchors();
  showProgress(`추가 검토 문장 ${candidates.length}개를 비교하는 중...`,35);
  const msg=await semanticRequest("analyze",{candidates,anchors},60000);showProgress("추가 검토 문장 검색 완료",88);return msg.result;
}
function getInput(){return{title:$("title").value.trim(),audience:$("audience").value,passageRef:$("passageRef").value.trim(),sermonType:$("sermonType").value,passageText:$("passageText").value.trim(),previousText:$("previousText").value.trim(),sermonText:$("sermonText").value.trim(),preferredSpeaker:$("preferredSpeaker").value.trim()}}
async function sha(obj){const b=new TextEncoder().encode(JSON.stringify(obj)),h=await crypto.subtle.digest("SHA-256",b);return[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("")}
function markdownToHtml(md){
  const lines=String(md||"").split("\n"),out=[];let inList=false;
  for(let line of lines){line=escapeHtml(line).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/`(.+?)`/g,"<code>$1</code>");
    if(/^### /.test(line)){if(inList){out.push("</ul>");inList=false}out.push(`<h3>${line.slice(4)}</h3>`)}
    else if(/^## /.test(line)){if(inList){out.push("</ul>");inList=false}out.push(`<h2>${line.slice(3)}</h2>`)}
    else if(/^# /.test(line)){if(inList){out.push("</ul>");inList=false}out.push(`<h1>${line.slice(2)}</h1>`)}
    else if(/^- /.test(line)){if(!inList){out.push("<ul>");inList=true}out.push(`<li>${line.slice(2)}</li>`)}
    else if(!line.trim()){if(inList){out.push("</ul>");inList=false}else out.push("<br>")}
    else{if(inList){out.push("</ul>");inList=false}out.push(`<p>${line}</p>`)}
  }if(inList)out.push("</ul>");return out.join("");
}
function renderReport(text){lastReport=String(text||"");$("report").innerHTML=markdownToHtml(lastReport)}
function rowLabel(row){return row.score===null?(row.status==="not_applicable"?"평가 제외":row.status==="deferred"?"평가 보류":"평가 불가"):`${row.score}점${row.status==="estimated"?" · 잠정":""}`}
function relationshipLabel(status){return status==="충분"?"확인":status==="부분"?"부분 확인":status==="위험"?"주의":"직접 탐지 없음"}
function buildStrengths(rule){
  const rows=RUBRIC.map(([k])=>rule.scores[k]).filter(x=>x.score!==null&&x.positive.length).sort((a,b)=>b.score-a.score||b.evidenceCount-a.evidenceCount).slice(0,4);
  if(!rows.length)return"- 직접 인용으로 설명할 강점 근거가 충분하지 않습니다.";
  return rows.map(row=>{const strongest=[...row.positive].sort((a,b)=>evidencePriority(row.key,b)-evidencePriority(row.key,a))[0];return`### ${row.name} (${row.score}점${row.status==="estimated"?" · 잠정":""})\n- 강점 근거: ${strongest.term}\n- 실제 문장: “${strongest.sentence}”`}).join("\n\n");
}
function remediationFor(row,item){
  const term=item?.term||"";
  if(/신명·문화권 혼동/.test(term))return"코끼리 얼굴의 신은 시바가 아니라 가네샤로 바로잡고, 본문 시대와 다른 문화권의 예화임을 구분해야 합니다.";
  if(/다신 존재 표현/.test(term))return"여러 신이 실제로 존재했다고 들리지 않도록 ‘당시 사람들이 여러 신을 믿고 섬겼다’로 고쳐야 합니다.";
  if(/본문 인용·전사/.test(term))return"본문 원문과 전사문을 대조하여 ‘너는 나 외에는 다른 신들을 네게 두지 말라’로 확인해야 합니다.";
  if(/계명 의미 축소/.test(term))return"존재 명제로만 바꾸지 말고, 하나님 외에 다른 신을 두거나 섬기지 말라는 언약적 명령으로 설명해야 합니다.";
  if(/조롱|비속/.test(term))return"청중의 집중과 설교의 품위를 해칠 수 있는 농담은 삭제하거나 중립적인 설명으로 바꿔야 합니다.";
  if(/군더더기/.test(term))return"‘아무튼·뭐였지’ 같은 연결어를 줄이고 예화 뒤에 본문 논지를 한 문장으로 다시 연결해야 합니다.";
  return"해당 표현을 본문과 교리 기준에 맞게 수정하고 전체 문맥에서 다시 확인해야 합니다.";
}
function buildWeaknesses(rule){
  const review=rule.factWarnings.filter(x=>/(?:그리스도의|분노하는 아버지|불신자의 의도|자연계시|비하 표현|의미 충돌|의지 자체|죽음 이후)/.test(x.term)).slice(0,6);
  const entries=review.map(x=>`### 확인 필요: ${x.term}\n- 문제 유형: 문맥·전사 확인 필요 — 오류 확정·자동 감점 아님\n- 실제 문장: “${x.sentence}”\n- 보완: 인용의 앞뒤 문맥과 실제 발화를 먼저 확인하고 교리 설명·청중 배려를 검토하십시오.`);
  const seen=new Set();
  for(const row of RUBRIC.map(([k])=>rule.scores[k])){
    for(const item of row.negative){
      if(seen.has(item.sentence))continue;seen.add(item.sentence);
      entries.push(`### ${row.name}: 표현 검토\n- 문제 유형: 직접 표현에 근거한 주의 후보 — 문맥 확인 전 오류 확정 아님\n- 실제 문장: “${item.sentence}”\n- 수정: ${remediationFor(row,item)}`);
    }
  }
  const risks=rule.relationships.filter(x=>x.status==="위험"&&x.evidence.length);
  for(const rel of risks)if(!rel.evidence.every(x=>seen.has(x)))entries.push(`### ${rel.name}: 관계 검토\n- 문제 유형: 문맥 확인 필요\n- 실제 문장: ${rel.evidence.map(s=>`“${s}”`).join(" / ")}\n- 보완: ${rel.description}`);
  const unresolved=rule.relationships.filter(x=>x.relevance==="핵심"&&["부분","미탐지"].includes(x.status));
  if(unresolved.length)entries.push(`### 관계 평가 보류\n- 대상: ${unresolved.map(x=>x.name).join(" · ")}\n- 판정: 규칙에서 관계 전체를 확인하지 못했습니다. 실제 설명 부족이나 교리 오류를 확정하지 않습니다.\n- 확인: 전문의 여러 문장에 걸친 설명을 검토한 뒤 부족 여부를 판단하십시오.`);
  const missed=(rule.coreConcepts||[]).filter(x=>x.status==="미탐지");
  if(missed.length)entries.push(`### 본문 설명 확인 필요\n- 대상: ${missed.map(x=>x.name).join(" · ")}\n- 판정: 본문에 있는 내용을 규칙에서 찾지 못했습니다. 미언급·불충분 여부는 전문 확인이 필요하며 자동 감점하지 않습니다.`);
  return entries.join("\n\n")||"- 직접 주의 후보가 탐지되지 않았습니다. 전체 신학적 정확성을 보증하는 판정은 아닙니다.";
}
function categoryReport(row){
  const positive=row.positive.map(x=>`${x.term} — “${x.sentence}”`).join(" / ")||"직접 긍정 근거 없음";
  const negative=row.negative.map(x=>`${x.term} — “${x.sentence}”`).join(" / ")||"직접 주의 근거 없음";
  const expression=(row.expressionCautions||[]).length?`\n- 표현상 유창성 참고: ${(row.expressionCautions||[]).map(x=>`${x.term} — “${x.sentence}”`).join(" / ")}`:"";
  const semantic=row.semanticEvidence.length?`\n- 추가 검토 문장 · 주제 유사도 ${(row.semanticEvidence[0].score*100).toFixed(0)}% — “${row.semanticEvidence[0].sentence}”`:"";
  return`### ${row.name}: ${rowLabel(row)}\n- 판정 상태: ${row.status==="rated"?"직접 근거 평가":row.status==="estimated"?"제한 근거 잠정 평가":row.status==="not_applicable"?"보조 항목 평가 제외":row.status==="deferred"?"직접 근거 미탐지 · 평가 보류":"필수 본문 입력 부족"}\n- 신뢰도: ${row.confidence}\n- 점수 근거: ${row.scoreBasisNotes.join(" / ")}\n- 긍정 근거: ${positive}\n- 주의 근거: ${negative}${expression}${semantic}`;
}
function buildReport(data,rule,meta={}){
  const prep=data.transcriptInfo||{},facts=rule.factWarnings.length?rule.factWarnings.map(x=>`- **${x.term}** — “${x.sentence}”`).join("\n"):"- 규칙에서 사실확인 후보를 탐지하지 못함 — 외부 사실의 정확성을 보증하지 않음";
  const relations=rule.relationships.map(x=>`### ${x.name}: ${relationshipLabel(x.status)}\n- 관련도: ${x.relevance}${x.relevance==="보조"?" · 미언급 자체는 감점하지 않음":""}\n- 평가: ${x.description}\n- 근거: ${x.evidence.length?x.evidence.map(s=>`“${s}”`).join(" / "):"직접 근거 문장 없음"}`).join("\n\n");
  const semanticLine=rule.semanticUsed?(rule.semanticSummary.acceptedCount?`- 추가 검토 문장 검색: 새로운 비중복 후보 ${rule.semanticSummary.acceptedCount}개 · 점수 반영 없음\n`:`- 추가 검토 문장 검색: 새로운 비중복 후보 없음 · 점수 반영 없음\n`):meta.semanticRequested?`- 추가 검토 문장 검색: 실행하지 못함 · ${meta.semanticReason||"준비 필요"}\n`:"";
  return`# ${data.title||"설교"} 분석 요약
- 버전: ${VERSION}
- 평가 기준: ${RUBRIC_VERSION}
- 본문 출처: ${passageSourceDescription(data)}
${data.passageSource?"- 본문 원문: "+data.passageSource.sources.join(" · ")+"\n":""}
- 분석 모드: 개혁신학 전문 규칙·관계 검증${rule.semanticUsed?" + 추가 검토 문장 검색":""}
- 최종 점수: ${rule.total===null?"산출 불가":rule.total}
- 최종 판정: ${rule.verdict}
- 점수 상태: ${rule.scoreStatus}
- 직접 근거 평가 범위: 원래 전체 가중치의 ${rule.coverage}% (분석 정확도를 뜻하지 않음)
- 총점 산출 범위: 원래 전체 가중치의 ${rule.availableWeight}% · 평가 보류·제외 항목은 총점에서 제외
- 본문별 평가 초점: ${rule.profileName}
${semanticLine}- 예상 설교 시간: ${rule.estimatedMinutes}분
- 전사 전처리: ${prep.speakerDetected?`${prep.selectedSpeaker} 주 발화자 선택 (${prep.selectionMode||"자동 추정"}) · 제외 화자 ${prep.excludedSpeakers.length?prep.excludedSpeakers.join(", "):"없음"}`:"화자 표기 없음 · 시간표시 제거"}
- 입력 해시: ${data.inputHash||"계산 전"}
- 본문-설교 핵심어·구절 겹침: ${rule.currentShared.length?rule.currentShared.join(", "):data.passageText?"뚜렷한 핵심어 겹침 없음":"본문 미입력"}
- 이전/지난 본문: ${rule.previousStatus}${rule.previousShared.length?` · 공유어 ${rule.previousShared.join(", ")}`:""}

## 1. 전체 판정
- **${rule.verdict} · ${rule.total===null?"점수 산출 불가":rule.total+"점"}**
- 이 판정은 실제 인용, 개혁신학 관계 규칙, 항목별 근거 밀도에 따른 1차 비평입니다.
- 총점은 평가 가능한 항목에 대한 잠정 점수입니다. 직접 근거를 못 찾은 항목은 평가를 보류하며 설명 부족으로 단정하지 않습니다. 사실확인 후보는 오류 확정이나 자동 감점 근거가 아닙니다.

## 2. 핵심 장점
${buildStrengths(rule)}

## 3. 핵심 단점·우선 보완점
${buildWeaknesses(rule)}

## 4. 개혁신학 관계 검증
${relations}
${rule.coreConcepts.length?"\n### 입력 본문의 설명 요소\n"+rule.coreConcepts.map(x=>`- ${x.name}: ${x.status} — ${x.description}${x.evidence.length?" / 근거: "+x.evidence.map(s=>`“${s}”`).join(" / "):""}`).join("\n"):""}

## 5. 항목별 전체 비평
${RUBRIC.map(([k])=>categoryReport(rule.scores[k])).join("\n\n")}

## 6. 예화·전사 사실확인
${facts}

## 7. 분석 투명성
- 점수 결정: 전문 규칙 엔진만 수행
- 근거 집계: 독립 문장 검증 뒤 집계하며 대표 인용 선택과 분리
- 미탐지 처리: 평가 보류·전문 확인 대상이며 설명 부족·교리 오류 확정 근거로 사용하지 않음
- 신학 관계 검증: 죄–그리스도–은혜–믿음, 율법–복음, 칭의–성화, 삼위일체, 언약적 구원–계명, 그리스도의 성취, 아담–그리스도 대표성, 정죄–칭의, 본문–적용
- 추가 검토 문장 검색: ${rule.semanticUsed?(rule.semanticSummary.acceptedCount?`새로운 비중복 후보 ${rule.semanticSummary.acceptedCount}개 · 점수와 장단점 판정에 반영하지 않음`:"새로운 비중복 후보 없음 · 점수와 장단점 판정에 반영하지 않음"):"실행하지 않음"}
- ChatGPT 정밀검토 패킷: 준비됨`;
}
function buildEvidenceIndex(rule){
  const rows=[];let n=0,seen=new Set();
  for(const[k,name]of RUBRIC){
    const row=rule.scores[k];
    for(const item of[...row.negative,...row.positive]){
      if(seen.has(item.sentence))continue;seen.add(item.sentence);rows.push({id:`E${++n}`,area:name,kind:row.negative.includes(item)?"주의":"긍정",term:item.term,text:item.sentence});if(n>=24)break;
    }if(n>=24)break;
  }
  return rows;
}
function buildReviewPacket(data,rule,report){
  const evidence=buildEvidenceIndex(rule),relations=rule.relationships.map(x=>`- ${x.name}: ${relationshipLabel(x.status)} — ${x.description}${x.evidence.length?` / 근거: ${x.evidence.map(s=>`“${s}”`).join(" / ")}`:""}`).join("\n");
  const evidenceText=evidence.length?evidence.map(x=>`${x.id} | ${x.area} | ${x.kind} | ${x.term} | “${x.text}”`).join("\n"):"직접 인용 색인 없음";
  return`# ChatGPT용 개혁신학 설교 정밀비평 요청

## 역할
당신은 보수적 개혁주의·장로교 신학과 강해설교 원리를 따르는 설교 비평자다. 아래 프로그램 판정을 그대로 옹호하지 말고 설교 전문과 본문을 독립적으로 재검토하라.

## 필수 원칙
1. 장점과 단점마다 설교 전문의 실제 문장을 정확히 인용하라.
2. 입력에 없는 성경 인물·장절·상징·예표·교리 관계를 만들어내지 마라.
3. 단어가 없다는 사실만으로 교리 오류라고 단정하지 마라. 해당 설교에서 반드시 다뤄야 할 내용인지 먼저 판단하라.
4. 명시적 오류, 불충분한 설명, 단순 미언급을 구분하라.
5. 본문 해석과 외부 역사 사실은 확정할 수 없으면 사실확인 필요로 표시하라.
6. 개혁신학 기준은 하나님의 주권과 은혜, 인간의 죄와 무능, 그리스도의 인격과 사역, 칭의와 성화, 율법과 복음, 언약과 구속사, 삼위일체를 포함한다.
7. 프로그램 점수와 근거 배정이 잘못됐으면 구체적으로 반박하고 수정 방향을 제시하라.
8. 한국어로 명료하게 작성하되 내부 추론 과정은 노출하지 마라.

## 설교 정보
- 제목: ${data.title||"미입력"}
- 본문 범위: ${data.passageRef||"미입력"}
- 청중: ${data.audience}
- 유형: ${data.sermonType}
- 프로그램 1차 점수: ${rule.total===null?"산출 불가":rule.total+"점"}
- 프로그램 1차 판정: ${rule.verdict}
- 직접 근거 평가 범위: ${rule.coverage}%

## 오늘 본문 내용
${data.passageText||"미입력 — 본문 정확성은 제한적으로만 판단하라."}

## 정제된 설교 전문
${data.sermonText}

## 프로그램 인용 근거 색인
${evidenceText}

## 프로그램 신학 관계 탐지
${relations}

## 프로그램 1차 보고서
${report}

## 요청 출력 형식
### 1. 핵심 총평과 최종 사용 판정
### 2. 가장 중요한 장점 최대 5개 — 판단·실제 인용·개혁신학 기준·확신도
### 3. 가장 중요한 단점 최대 5개 — 오류/불충분/미언급 구분·실제 인용·수정안·확신도
### 4. 본문 충실성과 문맥·주해
### 5. 복음과 그리스도 중심성
### 6. 개혁신학 적합성 — 주권·은혜·칭의·성화·언약·구속사
### 7. 삼위일체와 율법·복음
### 8. 적용·목회적 배려·구조
### 9. 예화·외부 사실과 전사 오류 확인 목록
### 10. 프로그램 판정 중 유지·수정·삭제할 내용
### 11. 설교자가 먼저 고칠 우선순위 5개
### 12. 평가 한계`;
}
function renderScores(rule){
  $("scoreCards").innerHTML=RUBRIC.map(([k,n])=>{const row=rule.scores[k];return`<div class="score-card"><span>${escapeHtml(n)}</span><b>${row.score===null?(row.status==="not_applicable"?"제외":row.status==="deferred"?"보류":"불가"):row.score}</b><small>${row.status==="rated"?"직접":row.status==="deferred"?"보류":row.status==="not_applicable"?"제외":"잠정"} · 근거 ${row.evidenceCount}개 · ${row.confidence}</small></div>`}).join("")+`<div class="score-card"><span>총점</span><b>${rule.total===null?"불가":rule.total}</b><small>${escapeHtml(rule.verdict)} · 직접 근거 ${rule.coverage}%</small></div>`;
}
function radarSvg(rule){
  const rows=RUBRIC.filter(([k])=>rule.scores[k].score!==null),cx=250,cy=220,r=150,N=rows.length;if(N<3)return"";
  const grids=[];for(let l=1;l<=5;l++){const p=[];for(let i=0;i<N;i++){const a=-Math.PI/2+i*2*Math.PI/N,rr=r*l/5;p.push(`${cx+Math.cos(a)*rr},${cy+Math.sin(a)*rr}`)}grids.push(`<polygon points="${p.join(" ")}" fill="none" stroke="rgba(255,255,255,.13)"/>`)}
  const axes=[],pts=[],labels=[];for(let i=0;i<N;i++){const[k,n]=rows[i],a=-Math.PI/2+i*2*Math.PI/N,v=rule.scores[k].score;axes.push(`<line x1="${cx}" y1="${cy}" x2="${cx+Math.cos(a)*r}" y2="${cy+Math.sin(a)*r}" stroke="rgba(255,255,255,.15)"/>`);pts.push(`${cx+Math.cos(a)*r*v/100},${cy+Math.sin(a)*r*v/100}`);const lx=cx+Math.cos(a)*(r+31),ly=cy+Math.sin(a)*(r+31),an=Math.cos(a)>.35?"start":Math.cos(a)<-.35?"end":"middle";labels.push(`<text x="${lx}" y="${ly}" fill="#dbeafe" font-size="11" text-anchor="${an}">${escapeHtml(n)}</text>`)}
  return`<svg class="radar" viewBox="0 0 500 440">${grids.join("")}${axes.join("")}<polygon points="${pts.join(" ")}" fill="rgba(96,165,250,.25)" stroke="#60a5fa" stroke-width="3"/>${labels.join("")}</svg>`;
}
function renderVisual(rule){
  const arr=RUBRIC.map(([k,n])=>({n,s:rule.scores[k].score,status:rule.scores[k].status})).filter(x=>x.s!==null),strong=[...arr].sort((a,b)=>b.s-a.s).slice(0,4),weak=[...arr].sort((a,b)=>a.s-b.s).slice(0,4),confirmed=arr.filter(x=>x.status==="rated").length;
  $("visualSummary").innerHTML=`<div class="metric-grid"><div class="metric"><div class="k">최종 점수</div><div class="v">${rule.total===null?"불가":rule.total}</div><div class="muted">${escapeHtml(rule.verdict)}</div></div><div class="metric"><div class="k">직접 근거 범위</div><div class="v">${rule.coverage}%</div><div class="muted">직접 근거로 평가한 가중치</div></div><div class="metric"><div class="k">신학 관계</div><div class="v">${rule.relationships.filter(x=>x.status==="충분").length}/${rule.relationships.length}</div><div class="muted">기본 관계 확인</div></div><div class="metric"><div class="k">직접 평가</div><div class="v">${confirmed}</div><div class="muted">10개 항목 중</div></div></div><div class="visual-grid"><div class="visual-card"><h3>항목별 균형도</h3>${radarSvg(rule)}</div><div class="visual-card"><h3>항목별 점수 비교</h3><div class="muted">상위</div><div class="tag-wrap">${strong.map(x=>`<span class="tag good">${escapeHtml(x.n)} ${x.s}${x.status==="estimated"?" 잠정":""}</span>`).join("")}</div><div class="muted" style="margin-top:12px">하위 · 실제 보완사항은 보고서 참조</div><div class="tag-wrap">${weak.map(x=>`<span class="tag bad">${escapeHtml(x.n)} ${x.s}${x.status==="estimated"?" 잠정":""}</span>`).join("")}</div><h3 style="margin-top:18px">신학 관계 상태</h3><div class="tag-wrap">${rule.relationships.map(x=>`<span class="tag ${x.status==="충분"?"good":x.status==="위험"?"bad":x.relevance==="보조"?"":"warn"}">${escapeHtml(x.name)} · ${relationshipLabel(x.status)}</span>`).join("")}</div></div></div>`;
}

let passageOrigin=null,passageLookupPromise=null,passageLookupController=null;
function passageNotice(message){$("passageLookupStatus").textContent=message;}
function clearPassageOrigin(){passageOrigin=null;$("passageSourceLink").hidden=true;}
function lookupPassage(){
  if(passageLookupPromise)return passageLookupPromise;
  const reference=$("passageRef").value.trim(),before=$("passageText").value;
  if(!reference){passageNotice("먼저 오늘 본문 범위를 입력하세요.");return Promise.resolve(false);}
  if(before.trim()&&!passageOrigin){passageNotice("직접 입력한 본문이 있습니다. 새 본문을 불러오려면 본문 내용 칸을 비워 주세요.");return Promise.resolve(false);}
  const controller=new AbortController();passageLookupController=controller;
  $("loadPassageBtn").disabled=true;
  passageLookupPromise=(async()=>{
    try{
      const result=await globalThis.SermonBible.fetchPassage(reference,{signal:controller.signal,onProgress:passageNotice});
      if(controller.signal.aborted||$("passageRef").value.trim()!==reference||$("passageText").value!==before){passageNotice("입력이 바뀌어 조회 결과를 적용하지 않았습니다. 다시 조회해 주세요.");return false;}
      $("passageText").value=result.text;
      passageOrigin={reference:result.reference,requestedReference:reference,version:result.version,provider:result.provider,sources:result.sources,text:result.text};
      const link=$("passageSourceLink");link.href=result.sources[0];link.hidden=false;
      passageNotice(`${result.reference} · 개역개정 ${result.verses.length}절 불러옴 · 대한성서공회`);
      return true;
    }catch(e){passageNotice(e.name==="AbortError"?"입력이 바뀌어 조회를 취소했습니다.":e.message);return false;}
    finally{$("loadPassageBtn").disabled=false;passageLookupController=null;passageLookupPromise=null;}
  })();
  return passageLookupPromise;
}
function handlePassageRefChange(){
  passageLookupController?.abort();
  if(passageOrigin&&$("passageText").value===passageOrigin.text){$("passageText").value="";clearPassageOrigin();passageNotice("범위가 변경되었습니다. 분석 실행 시 새 본문을 불러옵니다.");}
  else if($("passageText").value.trim())passageNotice("본문 범위가 변경되었습니다. 직접 입력한 본문과 일치하는지 확인하세요.");
}
function passageSourceDescription(input){
  return input.passageSource?`${input.passageSource.version} · ${input.passageSource.provider} · ${input.passageSource.reference}`:input.passageText?"직접 입력 · 역본 및 범위는 사용자가 확인":"본문 미입력";
}

async function runAnalysis({useSemantic=false}={}){
  if($("autoPassage").checked&&$("passageRef").value.trim()&&!$("passageText").value.trim()){
    if(!(await lookupPassage())){setStatus("본문 조회 미완료 · 다시 조회하거나 본문을 직접 입력하세요");return;}
  }
  const input=getInput();if(input.sermonText.length<100){alert("설교 전문을 충분히 입력하세요.");return}
  if(passageOrigin&&passageOrigin.text===input.passageText&&passageOrigin.requestedReference===input.passageRef){input.passageSource={reference:passageOrigin.reference,version:passageOrigin.version,provider:passageOrigin.provider,sources:passageOrigin.sources};}
  const prep=preprocessTranscript(input.sermonText,input.preferredSpeaker);input.transcriptInfo=prep;if(prep.text.length>=100)input.sermonText=prep.text;
  const semanticRequested=useSemantic,semanticCanRun=useSemantic&&semanticReady;
  const hash=await sha({...input,semantic:semanticCanRun?SEMANTIC_VERSION:"off",rubric:RUBRIC_VERSION}),cacheKey=CACHE_PREFIX+hash;input.inputHash=hash.slice(0,16);
  if($("cacheMode").value==="on"){
    let cached=null;try{cached=JSON.parse(localStorage.getItem(cacheKey)||"null")}catch{}if(cached?.report?.includes(VERSION)){const c=cached;lastResult=c;lastReviewPacket=c.reviewPacket;renderScores(c.rule);renderVisual(c.rule);renderReport(c.report);$("packetStatus").textContent="정밀검토 패킷 준비됨 · 동일 입력 결과에서 불러옴";setStatus("동일 입력 결과 불러옴");return}
  }
  showProgress("전문 규칙과 개혁신학 관계를 분석하는 중...",12);setStatus("전문 규칙 비평 중");
  let rule=ruleAnalyze(input),semanticReason="";
  if(semanticCanRun){
    try{const semantic=await runSemantic(input);rule=applySemanticFindings(rule,semantic)}catch(e){semanticReason=e.message;terminateSemanticWorker()}
  }else if(semanticRequested)semanticReason="검색 기능 준비 필요";
  const report=buildReport(input,rule,{semanticRequested,semanticReason}),reviewPacket=buildReviewPacket(input,rule,report);
  lastResult={data:input,rule,report,reviewPacket};lastReviewPacket=reviewPacket;renderScores(rule);renderVisual(rule);renderReport(report);
  $("packetStatus").textContent=`정밀검토 패킷 준비됨 · 정제 설교 ${input.sermonText.length.toLocaleString()}자 · 근거 색인 ${buildEvidenceIndex(rule).length}개`;
  showProgress("비평 완료",100);setStatus(`비평 완료 · ${rule.verdict}`);if($("cacheMode").value==="on")try{localStorage.setItem(cacheKey,JSON.stringify(lastResult))}catch{setStatus("비평 완료 · 저장 공간 부족으로 결과 캐시는 생략됨")}setTimeout(hideProgress,700);
}
function downloadText(text,filename){if(!text)return;const b=new Blob([text],{type:"text/markdown;charset=utf-8"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=filename;a.click();URL.revokeObjectURL(a.href)}
async function copyText(text,done){if(!text){setStatus("먼저 비평을 실행하세요");return}await navigator.clipboard.writeText(text);setStatus(done)}
function clearResultCache(){for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&k.startsWith(CACHE_PREFIX))localStorage.removeItem(k)}setStatus("동일 입력 결과 초기화됨")}
function updatePlan(){const d=deviceInfo();$("deviceModeBadge").textContent=d.ipad?"아이패드":d.mobile?"안드로이드·스마트폰":"노트북·컴퓨터";$("autoPlan").textContent=`${d.mobile?"모바일":"노트북"} · 비교 문장 최대 ${d.limit}개 · 보고서 표시 최대 4개`}

$("loadPassageBtn").addEventListener("click",lookupPassage);
$("passageRef").addEventListener("input",handlePassageRefChange);
$("passageText").addEventListener("input",()=>{passageLookupController?.abort();clearPassageOrigin();passageNotice("직접 입력 또는 수정한 본문을 사용합니다.")});
$("checkUpdateBtn").addEventListener("click",async()=>{try{const response=await fetch("/release.json?t="+Date.now(),{cache:"no-store"});if(!response.ok)throw new Error();const release=await response.json();$("updateStatus").textContent=release.version===VERSION?"현재 배포된 최신 버전입니다.":`배포 버전 ${release.version}이 있습니다. 입력을 보관하고 새로고침하세요.`;if("serviceWorker"in navigator){const r=await navigator.serviceWorker.getRegistration();await r?.update();}}catch{$("updateStatus").textContent="업데이트 확인 실패 · 인터넷 연결과 배포 상태를 확인하세요."}});
$("runningVersion").textContent=VERSION;
$("quickAnalyzeBtn").addEventListener("click",()=>{$("semanticMode").value="off";runAnalysis({useSemantic:false})});
$("semanticCheckBtn").addEventListener("click",checkSemanticCompatibility);
$("semanticPrepareBtn").addEventListener("click",prepareSemanticModel);
$("semanticAnalyzeBtn").addEventListener("click",()=>runAnalysis({useSemantic:$("semanticMode").value==="on"}));
$("semanticStopBtn").addEventListener("click",terminateSemanticWorker);
$("clearCacheBtn").addEventListener("click",clearResultCache);
$("copyBtn").addEventListener("click",()=>copyText(lastReport,"보고서 복사됨"));
$("downloadBtn").addEventListener("click",()=>downloadText(lastReport,`sermon-critique-v6-4-16-${new Date().toISOString().slice(0,10)}.md`));
$("packetCopyBtn").addEventListener("click",()=>copyText(lastReviewPacket,"ChatGPT 정밀검토 패킷 복사됨"));
$("packetDownloadBtn").addEventListener("click",()=>downloadText(lastReviewPacket,`chatgpt-sermon-review-packet-${new Date().toISOString().slice(0,10)}.md`));
$("semanticMode").addEventListener("change",updatePlan);
window.addEventListener("beforeunload",()=>{if(semanticWorker)semanticWorker.terminate()});
if("serviceWorker"in navigator)navigator.serviceWorker.register("/service-worker.js",{updateViaCache:"none"}).catch(()=>{});
updatePlan();setSemanticBusy(false);setStatus("전문 규칙 엔진 준비됨");
