/* Personagens originais da Clack, desenhadas por código. */
let _n=0;
const PELE=['#FBE0CF','#F3C9A8','#DFA67B','#B97A50','#8A5434','#5E3824'];
const mix=(h,k)=>{const n=parseInt(h.slice(1),16),f=v=>Math.max(0,Math.min(255,Math.round(k<0?v*(1+k):v+(255-v)*k)));return '#'+[n>>16,n>>8&255,n&255].map(v=>f(v).toString(16).padStart(2,'0')).join('')};
function boneca(o){
  const id='b'+(++_n),h=o.homem,p=o.pele||PELE[1],ps=mix(p,-.13),pe=mix(p,-.3),c=o.cabelo||'#4A2A1B',cs=mix(c,-.35),cl=mix(c,.22),a=o.cor||'#56061D',as=mix(a,-.2),al=mix(a,.15),b=o.cor2||'#F8F3E8',bs=mix(b,-.13),i=o.olho||'#6B4024',boca=o.boca||mix('#C4495A',-.02);
  const S=[],ZC=`translate(200 226) scale(${h?1.05:1.08}) translate(-200 -226)`;const d=(s)=>S.push(s);
  const pose=o.pose||'solto',roupa=o.roupa||'blazer';
  d(`<defs><linearGradient id="${id}h" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${cl}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${cs}"/></linearGradient>
  <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2=".4"><stop offset="0" stop-color="${al}"/><stop offset=".55" stop-color="${a}"/><stop offset="1" stop-color="${as}"/></linearGradient>
  <linearGradient id="${id}p" x1="0" y1="0" x2="1" y2=".25"><stop offset=".45" stop-color="${p}"/><stop offset="1" stop-color="${ps}"/></linearGradient>
  <radialGradient id="${id}i" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="${mix(i,.4)}"/><stop offset="1" stop-color="${mix(i,-.35)}"/></radialGradient>
  <pattern id="${id}l" width="14" height="15" patternUnits="userSpaceOnUse"><rect width="14" height="15" fill="#FFFDF8"/><rect y="0" width="14" height="5" fill="#022E4C"/></pattern>
  <pattern id="${id}f" width="44" height="44" patternUnits="userSpaceOnUse"><g fill="${b}"><circle cx="10" cy="7" r="3.4"/><circle cx="15" cy="11" r="3.4"/><circle cx="13" cy="17" r="3.4"/><circle cx="7" cy="17" r="3.4"/><circle cx="5" cy="11" r="3.4"/><circle cx="34" cy="31" r="2.6"/><circle cx="38" cy="34" r="2.6"/><circle cx="36" cy="39" r="2.6"/><circle cx="32" cy="39" r="2.6"/><circle cx="30" cy="34" r="2.6"/></g><g fill="#E0BC58"><circle cx="10" cy="12" r="2.6"/><circle cx="34" cy="35" r="2"/></g><path d="M20 24q5-1 6-6" stroke="${mix(a,-.35)}" fill="none" stroke-width="1.6"/></pattern>
  <pattern id="${id}g" width="36" height="36" patternUnits="userSpaceOnUse"><rect width="36" height="36" fill="#FFFBF4"/>${[[10,10,3.1],[28,27,2.700]].map(([x,y,r])=>`<g transform="translate(${x} ${y})"><path d="M${r*1.6} ${r*1.6}q6 1 8 6-7 0-8-6Z" fill="#7FA184"/>${[0,72,144,216,288].map(t=>`<circle cx="0" cy="${-r*1.25}" r="${r}" transform="rotate(${t})" fill="${a}"/>`).join('')}<circle r="${r*.8}" fill="#E0BC58"/></g>`).join('')}<circle cx="29" cy="8" r="1.700" fill="${al}"/><circle cx="9" cy="28" r="1.700" fill="${al}"/></pattern>
  <pattern id="${id}t" width="12" height="16" patternUnits="userSpaceOnUse"><path d="M1 2q5 8 5 0M6 2q0 8 5 0" transform="translate(0 3)" stroke="${as}" stroke-opacity=".45" stroke-width="1.6" fill="none"/></pattern></defs>`);
  const H=`url(#${id}h)`,R=`url(#${id}r)`,P=`url(#${id}p)`;
  const cab=o.corte||'ondas';
  /* cabelo de trás */
  const tras={
   ondas:`<path d="M200 38C128 36 108 92 112 150c3 40-22 62-18 106 3 32 20 40 14 72 26 22 58 6 66-18h52c8 24 40 40 66 18-6-32 11-40 14-72 4-44-21-66-18-106 4-58-16-114-88-112Z" fill="${H}"/><path d="M114 190c-8 34 2 58-2 96M286 190c8 34-2 58 2 96M126 230c-4 30 4 50 0 84M274 230c4 30-4 50 0 84" stroke="${cs}" stroke-width="4" fill="none" opacity=".55"/>`,
   liso:`<path d="M200 38c-70-2-90 50-88 108l-8 190c30 10 60 6 74-4h44c14 10 44 14 74 4l-8-190c2-58-18-110-88-108Z" fill="${H}"/><path d="M122 180l-4 148M136 230l-2 104M278 180l4 148M264 230l2 104" stroke="${cs}" stroke-width="3" opacity=".5"/>`,
   bob:`<path d="M200 38c-74-2-96 56-92 118 2 34-8 52 2 76 14 16 44 14 56 0h68c12 14 42 16 56 0 10-24 0-42 2-76 4-62-18-120-92-118Z" fill="${H}"/>`,
   coque:`<circle cx="200" cy="22" r="36" fill="${H}"/><path d="M176 10q24-18 46 4M170 28q30 22 60 0" stroke="${cs}" stroke-width="3.5" fill="none" opacity=".6"/><path d="M200 42c-62 0-80 46-76 104l6 46h140l6-46c4-58-14-104-76-104Z" fill="${H}"/>`,
   rabo:`<path d="M236 40c60-20 92 30 82 92-6 40 14 70-8 118-8 18-34 22-40 6 8-40-14-70-10-116Z" fill="${H}"/><path d="M292 70c20 50-8 100 8 160" stroke="${cs}" stroke-width="4" fill="none" opacity=".5"/><path d="M200 42c-62 0-80 46-76 104l6 40h140l6-40c4-58-14-104-76-104Z" fill="${H}"/>`,
   cacheado:(()=>{let s='';const L=[[200,46,50],[152,58,44],[248,58,44],[116,96,42],[284,96,42],[100,142,42],[300,142,42],[96,190,42],[304,190,42],[108,236,42],[292,236,42],[136,268,34],[264,268,34],[150,110,50],[250,110,50],[140,190,50],[260,190,50]];L.forEach(([x,y,r])=>s+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`);L.slice(0,13).forEach(([x,y,r],k)=>s+=`<path d="M${x-r*.5} ${y}a${r*.5} ${r*.5} 0 1 1 ${r*.7} ${r*.42}" stroke="${k%2?cl:cs}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6"/>`);return s})(),
   trancas:(()=>{let s=`<path d="M200 42c-64 0-82 46-78 108l6 50h144l6-50c4-62-14-108-78-108Z" fill="${H}"/>`;return s})(),
   curto:'',onda:'',crespo:'',lateral:''
  }[cab];
  if(!h||tras)d(`<g class="cab" transform="${ZC}">${tras||''}</g>`);
  /* pernas */
  const calca=(k,s)=>`<path d="M${h?136:140} 462C132 560 ${h?142:140} 700 ${h?144:148} 838h44l10-300 10 300h44C262 700 268 560 ${h?264:260} 462Z" fill="${k}"/><path d="M201 520l-3 316M150 700q14 8 34 4M224 704q16 6 32-2" stroke="${s}" stroke-width="3" fill="none"/>`;
  const sap=(k)=>h?`<path d="M136 836h56v26q0 8-10 8h-50q-14 0-10-14 4-10 14-12Z" fill="${k}"/><path d="M208 836h56q-0 8 10 12 14 14 0 22h-56q-10 0-10-8Z" fill="${k}"/>`:`<path d="M150 838h38l4 26q-2 8-24 8-28 0-26-10Z" fill="${k}"/><path d="M212 838h38l8 24q2 10-26 10-22 0-24-8Z" fill="${k}"/>`;
  const pernas=`<path d="M156 640l4 200h28l8-200ZM204 640l8 200h28l4-200Z" fill="${P}"/>`;
  /* braço: ombro→cotovelo→mão */
  const w=h?42:35,ox=h?122:134;
  const braco=(lado,pz,manga,curta)=>{
    const s=lado; /* -1 esquerda da tela, 1 direita */
    const X=v=>200+s*v,so=200-ox-2;
    const pt={solto:[[so,292],[so+16,380],[so+6,470]],aceno:[[so,292],[so+46,352],[so+52,246]],cintura:[[so,292],[so+50,372],[so-12,436]],segura:[[so,292],[so+22,392],[so-52,376]],cruza:[[so,292],[so+20,386],[so-90,404]]}[pz];
    const [A,B,C]=pt,M=[(B[0]+C[0])/2,(B[1]+C[1])/2],pt2=q=>`${X(q[0])} ${q[1]}`;
    const ang=Math.atan2(C[1]-B[1],s*(C[0]-B[0]))*180/Math.PI-90;
    const mao=`<g transform="translate(${pt2(C)}) rotate(${ang}) scale(${s*(h?1.12:1)},${h?1.12:1})"><path d="M-11 -10C-14 6-13 16-8 28c3 8 14 9 17 1 4-10 5-24 2-38Z" fill="${p}"/><path d="M-10 0c-8 4-10 14-6 19 4 2 6-4 9-8Z" fill="${p}"/><path d="M-2 18l1 12M4 17l1 12" stroke="${pe}" stroke-width="1.6" opacity=".55"/>${o.anel&&s>0?'<path d="M2 14h8" stroke="#E0BC58" stroke-width="3"/>':''}</g>`;
    if(curta){return `<path d="M${pt2(A)}Q${pt2([ (A[0]+B[0])/2+3,(A[1]+B[1])/2])} ${pt2(B)}L${pt2(C)}" stroke="${s>0?ps:p}" stroke-width="${w-10}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${mao}<g transform="translate(200 0) scale(${s} 1)"><path d="M${so-28} 260C${so+8} 250 ${so+32} 276 ${so+30} 318Q${so+26} 334 ${so+8} 336 ${so-10} 338 ${so-20} 328Z" fill="${manga}"/><path d="M${so+28} 324Q${so+10} 338 ${so-18} 328" stroke="${as}" stroke-width="4" fill="none"/><path d="M${so+4} 268q12 10 14 34" stroke="${as}" stroke-width="3" fill="none" opacity=".5"/></g>`}
    return `${mao}<path d="M${pt2(A)}Q${pt2([(A[0]+B[0])/2+4,(A[1]+B[1])/2])} ${pt2(B)}L${pt2([B[0]+(C[0]-B[0])*.9,B[1]+(C[1]-B[1])*.9])}" stroke="${manga}" stroke-width="${w}" stroke-linecap="butt" stroke-linejoin="round" fill="none"/><circle cx="${X(A[0])}" cy="${A[1]}" r="${w/2}" fill="${manga}"/><path d="M${pt2([B[0]-w*.35,B[1]-6])}q${s*8} 6 ${s*18} 3" stroke="#000" stroke-opacity=".16" stroke-width="3" fill="none"/>`};
  const ombro=h?`M178 236L112 268Q100 276 102 300L122 470H278L298 300Q300 276 288 268L222 236Z`:`M180 236L128 266Q116 274 120 296C128 330 154 350 156 382C156 412 136 440 132 474H268C264 440 244 412 244 382C246 350 272 330 280 296Q284 274 272 266L220 236Z`;
  const cint=`<path d="M${h?112:128} 300Q150 370 140 474" stroke="#000" stroke-opacity=".08" stroke-width="8" fill="none"/>`;
  const golaV=(k)=>`<path d="M180 238L200 ${h?282:290} 220 238Z" fill="${k}"/>`;
  const saia=(k,ks)=>pernas+`<path d="M138 440C130 500 112 600 106 700q94 26 188 0C288 600 270 500 262 440Z" fill="${k}"/><path d="M160 460Q140 590 134 705M181 460q-10 140-14 252M200 460v256M219 460q10 140 14 252M240 460q20 130 26 245" stroke="${ks}" stroke-width="5" fill="none"/>`;
  const baixo=()=>{const k=o.cor3||'#33536B',ks=mix(k,-.22);return o.saia&&!h?saia(k,ks):calca(k,mix(k,-.25))};
  let braE,braD,corpo='',frente='';
  const pE=pose==='aceno'?'solto':pose==='segura'?'solto':pose,pD=pose;
  if(roupa==='blazer'){
    corpo=baixo()+sap(h?'#3A241C':'#F3EEE4')+`<path d="${ombro}" fill="${b}"/>`+golaV(p);
    frente=`<path d="M${h?178:180} 234L${h?112:126} 266Q${h?100:114} 276 ${h?100:116} 300${h?'L116 508':'C130 340 150 350 148 392 148 440 128 480 122 530'}H176C186 440 186 360 172 268Z" fill="${R}"/><path d="M${h?222:220} 234L${h?288:274} 266Q${h?300:286} 276 ${h?300:284} 300${h?'L284 508':'C270 340 250 350 252 392 252 440 272 480 278 530'}H224C214 440 214 360 228 268Z" fill="${R}"/><path d="M180 234l-24 34 12 14-8 12 26 84q8-60-4-118Z" fill="${al}"/><path d="M220 234l24 34-12 14 8 12-26 84q-8-60 4-118Z" fill="${a}"/><path d="M180 234l-24 34 12 14-8 12 26 84M220 234l24 34-12 14 8 12-26 84" stroke="${as}" stroke-width="2.5" fill="none"/><circle cx="182" cy="410" r="4.5" fill="#E0BC58"/><path d="M134 452h32M234 452h32" stroke="${as}" stroke-width="5"/>`;
    braE=braco(-1,pE,R);braD=braco(1,pD,as);
  }else if(roupa==='trench'){
    const t=a;corpo=baixo()+sap('#56061D')+`<path d="${ombro}" fill="url(#${id}l)"/><path d="M176 238q24 26 48 0l-6-8h-36Z" fill="${p}"/>`;
    frente=`<path d="M180 234L126 266Q114 276 118 300C132 340 146 356 146 392L112 650Q140 664 170 654C184 540 188 380 172 268Z" fill="${R}"/><path d="M220 234L274 266Q286 276 282 300C268 340 254 356 254 392L288 650Q260 664 230 654C216 540 212 380 228 268Z" fill="${R}"/><path d="M180 232l-34 22 4 34 26 8 10 40q2-60-6-104Z" fill="${al}"/><path d="M220 232l34 22-4 34-26 8-10 40q-2-60 6-104Z" fill="${a}"/><path d="M180 232l-34 22 4 34 26 8 10 40M220 232l34 22-4 34-26 8-10 40" stroke="${as}" stroke-width="2.5" fill="none"/><path d="M142 384q18 8 40 6v18q-22 2-42-6ZM258 384q-18 8-40 6v18q22 2 42-6Z" fill="${as}"/><path d="M216 398q14 30 8 84l14-4q4-50-10-82Z" fill="${as}"/><path d="M140 470l30 6M260 470l-30 6" stroke="${as}" stroke-width="6"/><g fill="#6B4024"><circle cx="166" cy="340" r="5"/><circle cx="234" cy="340" r="5"/><circle cx="170" cy="440" r="5"/><circle cx="230" cy="440" r="5"/></g>`;
    braE=braco(-1,pE,R);braD=braco(1,pD,as);
  }else if(roupa==='vestido'){
    corpo=pernas+sap(o.cor3||'#022E4C')+`<path d="${ombro}" fill="${R}"/><path d="M156 384C146 450 100 560 92 690q108 34 216 0C300 560 254 450 244 384Z" fill="${R}"/><path d="${ombro}" fill="url(#${id}f)"/><path d="M156 384C146 450 100 560 92 690q108 34 216 0C300 560 254 450 244 384Z" fill="url(#${id}f)"/><path d="M160 420Q140 560 134 696M200 420v290M240 420q20 140 26 276" stroke="${as}" stroke-width="5" fill="none" opacity=".6"/><path d="M172 236q28 44 56 0l-8-4h-40Z" fill="${p}"/><path d="M168 236q32 56 64 0" stroke="${as}" stroke-width="4" fill="none"/>`;
    frente=`<path d="M154 376q46 12 92 0v18q-46 12-92 0Z" fill="${mix(a,-.38)}"/><rect x="190" y="380" width="22" height="18" rx="4" fill="none" stroke="#E0BC58" stroke-width="4"/>`;
    braE=braco(-1,pE,R,1);braD=braco(1,pD,a,1);
  }else if(roupa==='trico'){
    const k=o.cor3||'#33536B',ks=mix(k,-.22);
    corpo=(h?calca(k,ks):pernas+`<path d="M146 400C140 480 108 580 102 700q98 28 196 0C292 580 260 480 254 400Z" fill="${k}"/><path d="M160 430Q138 580 130 706M180 430q-10 150-14 282M200 430v286M220 430q10 150 14 282M240 430q20 150 30 276" stroke="${ks}" stroke-width="5" fill="none"/>`)+sap(h?'#3A241C':'#56061D')+`<path d="${ombro}" fill="${R}"/><path d="${ombro}" fill="url(#${id}t)"/><path d="M${h?126:134} 456h${h?148:132}v20q-${h?74:66} 8-${h?148:132} 0Z" fill="${as}"/>`;
    frente=h?`<path d="M172 240l28 46 28-46-8-10h-40Z" fill="${b}"/><path d="M200 262l-22-26-10 10 18 30ZM200 262l22-26 10 10-18 30Z" fill="${b}" stroke="${bs}" stroke-width="2"/>`:`<path d="M170 226q30 16 60 0l4 24q-34 20-68 0Z" fill="${al}"/><path d="M168 246q32 18 64 0" stroke="${as}" stroke-width="3" fill="none"/>`;
    braE=braco(-1,pE,R);braD=braco(1,pD,as);
  }else if(roupa==='social'){ /* blusa de laço por dentro da calça social */
    const k='#FBF8F1',ks='#CFC5B4',kl='#A9784B'; /* calça branca: combina com todas as cores */
    corpo=`<path d="M140 440C126 500 140 700 146 840h46l8-300 8 300h46C260 700 274 500 260 440Z" fill="${k}" stroke="${ks}" stroke-width="2.500"/><path d="M200 500v42M168 500q-4 170 0 336M232 500q4 170 0 336" stroke="${ks}" stroke-width="3" fill="none"/>`+sap('#C39A74')+`<path d="${ombro}" fill="${R}"/><path d="M151 300q8 34 16 60M249 300q-8 34-16 60M176 330q4 40 0 80M224 330q-4 40 0 80" stroke="${as}" stroke-width="3" fill="none" opacity=".55"/>`;
    frente=`<path d="M152 412Q200 424 248 412Q267 440 270 484Q200 500 130 484Q133 440 152 412Z" fill="${k}"/><path d="M168 440q-4 24-18 36M232 440q4 24 18 36M200 440v60" stroke="${ks}" stroke-width="4" fill="none"/><path d="M151 410Q200 422 249 410l3 17Q200 440 148 427Z" fill="${kl}"/><rect x="188" y="415" width="24" height="17" rx="4" fill="none" stroke="#E0BC58" stroke-width="4"/><path d="M176 236q24 34 48 0l-6-6h-36Z" fill="${p}"/><path d="M174 234q26 44 52 0l8 10q-34 50-68 0Z" fill="${al}"/><path d="M200 272C176 252 160 258 160 272s18 20 40 4ZM200 272C224 252 240 258 240 272s-18 20-40 4Z" fill="${al}" stroke="${as}" stroke-width="2.500"/><path d="M194 278l-12 62 14-6 8-54ZM206 278l14 56-14-4-6-50Z" fill="${al}" stroke="${as}" stroke-width="2.500" stroke-linejoin="round"/><ellipse cx="200" cy="274" rx="8" ry="9" fill="${as}"/>`;
    braE=braco(-1,pE,R);braD=braco(1,pD,as);
  }else if(roupa==='jardineira'&&o.saia){ /* versão JW: blusa florida sem gola + saia */
    const fl=`url(#${id}g)`,sb=mix('#FFFBF4',-.16);
    corpo=pernas+sap('#C39A74')+`<path d="${ombro}" fill="${fl}"/><path d="M150 306q8 30 16 56M250 306q-8 30-16 56" stroke="${sb}" stroke-width="3" fill="none"/><path d="M148 408C130 440 120 560 100 700q24 14 50 4 25 14 50 4 25 10 50-4 26 10 50-4C280 560 270 440 252 408Z" fill="${R}"/><path d="M168 430Q152 570 150 702M190 430q-2 140-4 276M212 430q6 140 14 274M234 430q18 130 28 268" stroke="${as}" stroke-width="4" fill="none" opacity=".75"/>`;
    frente=`<path d="M150 400Q200 414 250 400l3 20Q200 434 147 420Z" fill="${as}"/><path d="M200 260v140" stroke="${sb}" stroke-width="3"/><g fill="${al}" stroke="${as}" stroke-width="1.500"><circle cx="200" cy="284" r="4.500"/><circle cx="200" cy="322" r="4.500"/><circle cx="200" cy="360" r="4.500"/></g><path d="M172 235q28 44 56 0l-8-5h-40Z" fill="${p}"/><path d="M171 235q29 46 58 0" stroke="${a}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M200 414c-16-12-28-8-28 2s14 12 28 2c14 10 28 8 28-2s-12-14-28-2Z" fill="${al}" stroke="${as}" stroke-width="2"/><path d="M195 420l-10 40 11-4 6-32ZM205 420l10 36-11-2-5-30Z" fill="${al}" stroke="${as}" stroke-width="2"/><circle cx="200" cy="417" r="5" fill="${as}"/>`;
    braE=braco(-1,pE,fl,1);braD=braco(1,pD,fl,1);
  }else if(roupa==='jardineira'){ /* camiseta listrada + jardineira de calça larga */
    const cv=`<path d="M136 440C124 540 128 700 121 846h71l8-314 8 314h71C272 700 276 540 264 440Z" fill="${R}"/><path d="M200 470v62M154 520q-6 150-8 300M246 520q6 150 8 300" stroke="${as}" stroke-width="3" fill="none"/><path d="M121 822h71l-1 26h-71ZM208 822h71l1 26h-71Z" fill="${al}"/>`;
    corpo=sap('#FFFDF8')+`<path d="${ombro}" fill="url(#${id}l)"/><path d="M174 236q26 34 52 0l-6-6h-40Z" fill="${p}"/><path d="M172 237q28 38 56 0" stroke="#FFFDF8" stroke-width="7" fill="none"/>`+cv;
    frente=`<path d="M162 237l4 97M238 237l-4 97" stroke="${as}" stroke-width="15"/><path d="M158 324h84l8 84q14 30 16 64H134q2-34 16-64Z" fill="${R}"/><path d="M163 331h74" stroke="${al}" stroke-width="3" stroke-dasharray="7 5"/><path d="M176 350h48v34q-24 14-48 0Z" fill="${al}" stroke="${as}" stroke-width="3"/><path d="M148 412q52 10 104 0" stroke="${as}" stroke-width="5" fill="none"/><path d="M142 432q8 26 26 26M258 432q-8 26-26 26" stroke="${as}" stroke-width="4" fill="none"/><circle cx="166" cy="334" r="8" fill="#E0BC58"/><circle cx="234" cy="334" r="8" fill="#E0BC58"/>`;
    braE=braco(-1,pE,`url(#${id}l)`,1);braD=braco(1,pD,`url(#${id}l)`,1);
  }else if(roupa==='avental'){
    corpo=calca('#33536B','#223a4c')+sap('#3A241C')+`<path d="${ombro}" fill="${b}"/>`+golaV(p)+`<path d="M200 288l-24-50-14 14 22 42ZM200 288l24-50 14 14-22 42Z" fill="${b}" stroke="${bs}" stroke-width="3"/>`;
    frente=`<path d="M150 318h100l10 70 22 20 6 220H112l6-220 22-20Z" fill="${R}"/><path d="M152 320l14-70M248 320l-14-70" stroke="${as}" stroke-width="9"/><path d="M158 470h84v60q-42 16-84 0Z" fill="${as}"/>`;
    braE=braco(-1,pE,b);braD=braco(1,pD,bs);
  }else if(roupa==='terno'){
    corpo=(o.saia&&!h?saia(a,as):calca(a,as))+sap('#1d1310')+`<path d="${ombro}" fill="#FFFDF8"/><path d="M190 262h20l8 100-18 22-18-22Z" fill="${b}"/>`;
    frente=`<path d="M178 234L112 266Q100 276 100 300l16 208h70C190 440 190 370 176 262Z" fill="${R}"/><path d="M222 234l66 32q12 10 12 34l-16 208h-70C210 440 210 370 224 262Z" fill="${as}"/><path d="M178 234l-24 40 36 90q0-70-10-104ZM222 234l24 40-36 90q0-70 10-104Z" fill="${al}"/>${o.placa?'<rect x="232" y="318" width="36" height="16" rx="3" fill="#E0BC58"/>':''}`;
    braE=braco(-1,pE,R);braD=braco(1,pD,as);
  }
  d(`<g class="corpo">${pD==='solto'||pD==='aceno'?braD:''}${pE==='solto'?braE:''}${corpo}`);
  /* pescoço */
  d(`<path d="M${h?174:180} 196h${h?52:40}v40q-${h?26:20} 18-${h?52:40} 0Z" fill="${ps}"/><path d="M${h?174:180} 210q${h?26:20} 32 ${h?52:40} 4v-14h-${h?52:40}Z" fill="${pe}" opacity=".45"/>`);
  if(o.colar)d(`<path d="M178 240q22 34 44 0" stroke="#E0BC58" stroke-width="3" fill="none"/><circle cx="200" cy="259" r="5" fill="#E0BC58"/>`);
  d(frente);
  if(o.lenco)d(`<path d="M168 224q32 22 64 0l8 20q-40 28-80 0Z" fill="${o.lenco}"/><path d="M182 250l-22 52 26-8 12-40Z" fill="${mix(o.lenco,-.15)}"/><path d="M202 252l14 56 14-20-14-40Z" fill="${o.lenco}"/>`);
  if(pD!=='solto'&&pD!=='aceno')d(braD);if(pE!=='solto')d(braE);
  if(o.bolsa)d(`<path d="M272 262Q200 380 142 470" stroke="${mix(o.bolsa,-.2)}" stroke-width="6" fill="none"/><path d="M100 462h72q8 0 8 10l2 50q0 12-12 12h-68q-12 0-12-12l2-50q0-10 8-10Z" fill="${o.bolsa}"/><path d="M92 470h88l-20 34h-48Z" fill="${mix(o.bolsa,-.18)}"/><circle cx="136" cy="504" r="5" fill="#E0BC58"/>`);
  if(o.item)d(`<g transform="translate(200 0)">${o.item}</g>`);
  d('</g>');
  /* cabeça */
  d(`<g transform="${ZC}"><g class="cabeca"><ellipse cx="${h?132:135}" cy="156" rx="11" ry="17" fill="${p}"/><ellipse cx="${h?268:265}" cy="156" rx="11" ry="17" fill="${ps}"/>`);
  d(h?`<path d="M134 128C132 176 140 204 166 224 184 238 216 238 234 224 260 204 268 176 266 128 266 80 242 58 200 58S134 80 134 128Z" fill="${P}"/>`:`<path d="M136 130C133 176 146 206 178 226 192 234 208 234 222 226 254 206 267 176 264 130 264 82 240 58 200 58S136 82 136 130Z" fill="${P}"/>`);
  if(o.barba)d(`<path d="M135 160C136 200 150 238 200 240 250 238 264 200 265 160 258 186 244 194 228 192 212 184 188 184 172 192 156 194 142 186 135 160Z" fill="${c}" opacity="${o.barba}"/>`);
  d(`<g fill="#E2606A" opacity="${h?.1:.24}"><ellipse cx="155" cy="186" rx="15" ry="9"/><ellipse cx="245" cy="186" rx="15" ry="9"/></g>`);
  if(o.sardas)d(`<g fill="${pe}" opacity=".6">${[[150,180],[158,184],[165,179],[235,179],[242,184],[250,180]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.7"/>`).join('')}</g>`);
  const olho=(x,s)=>`<g class="aberto"><path d="M${x-17} 158C${x-12} ${h?144:140} ${x+12} ${h?144:140} ${x+17} 157 ${x+10} 171 ${x-10} 171 ${x-17} 158Z" fill="#fff"/><g class="iris"><circle cx="${x}" cy="156" r="${h?10:11.5}" fill="url(#${id}i)"/><circle cx="${x}" cy="156" r="5.4" fill="#1b0f0b"/><circle cx="${x+4}" cy="151" r="3.8" fill="#fff"/><circle cx="${x-4}" cy="161" r="1.8" fill="#fff" opacity=".8"/></g><path d="M${x-18} 159C${x-12} ${h?142:137} ${x+12} ${h?142:137} ${x+18} 158" stroke="#22130e" stroke-width="${h?4:5.5}" fill="none" stroke-linecap="round"/>${h?'':`<path d="M${x+s*18} 157l${s*8} -7M${x+s*14} 149l${s*6} -8" stroke="#22130e" stroke-width="3" stroke-linecap="round"/><path d="M${x-14} 140q14-9 28 0" stroke="${pe}" stroke-width="2" fill="none" opacity=".5"/>`}</g><path class="fechado" d="M${x-16} 158q16 ${'-14'} 32 0" stroke="#22130e" stroke-width="5" fill="none" stroke-linecap="round"/><g class="sono"><path d="M${x-19} 136h38v21q-19 7-38 0Z" fill="${p}"/><path d="M${x-18} 157q18 7 36 0" stroke="#22130e" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
  d(`<g class="olhos" ${h?'':'transform="translate(200 157) scale(1.07 1.1) translate(-200 -157)"'}>${olho(171,-1)}${olho(229,1)}</g>`);
  const br=mix(c,-.2);
  d(`<g class="sobr" stroke="${br}" stroke-width="${h?7.5:5}" fill="none" stroke-linecap="round"><path d="M154 ${h?130:128}q16-${h?7:10} 31-1"/><path d="M215 ${h?129:127}q15-${h?6:9} 31 1"/></g>`);
  d(`<g class="sobrq" stroke="${br}" stroke-width="${h?7.5:5}" fill="none" stroke-linecap="round"><path d="M154 126q18-3 33 11"/><path d="M246 126q-18-3-33 11"/><path d="M196 128v10M204 128v10" stroke="${pe}" stroke-width="2.500"/></g>`);
  d(`<path d="M200 164q-6 14-6 18 4 5 11 2" stroke="${pe}" stroke-width="3" fill="none" stroke-linecap="round"/>`);
  const cb=h?mix(p,-.38):boca;
  d(`<g class="b-riso"><path d="M${h?180:182} 202q${h?20:18} ${h?14:15} ${h?40:36} 0" stroke="${cb}" stroke-width="${h?4:3.6}" fill="none" stroke-linecap="round"/>${h?'':`<path d="M190 204q5-5 10-2 5-3 10 2-10 4-20 0Z" fill="${cb}"/><path d="M192 211q8 5 16 0" stroke="${cb}" stroke-width="4" stroke-linecap="round" fill="none"/>`}</g>
  <g class="b-fala"><path d="M180 199q20-7 40 0-2 22-20 22t-20-22Z" fill="#6d1622"/><path d="M183 200q17-5 34 0l-1 6h-32Z" fill="#fff"/><path d="M188 216q12-8 24 0-5 6-12 6t-12-6Z" fill="#E77A80"/>${h?'':`<path d="M180 199q20-7 40 0-2 22-20 22t-20-22Z" fill="none" stroke="${cb}" stroke-width="4"/>`}</g>
  <g class="b-oh"><ellipse cx="200" cy="207" rx="8" ry="10" fill="#6d1622" stroke="${cb}" stroke-width="3.5"/></g>`);
  /* cabelo da frente */
  const fr={
   ondas:`<path d="M204 44C150 40 122 78 124 146c2 24-4 40-8 56 26-14 24-60 34-84 12-26 36-40 54-74Z" fill="${H}"/><path d="M200 44c56-4 82 34 76 102-2 24 4 40 8 56-26-14-24-60-36-86-10-22-32-40-48-72Z" fill="${H}"/><path d="M188 58c-34 16-52 48-54 90M216 58c32 18 46 50 50 90" stroke="${cl}" stroke-width="4" fill="none" opacity=".7"/>`,
   liso:`<path d="M200 42c-58 0-82 36-78 104l2 60c12-10 14-40 14-62q30-10 62-10t62 10c0 22 2 52 14 62l2-60c4-68-20-104-78-104Z" fill="${H}"/><path d="M160 60q-14 40-12 78M184 52q-8 44-6 82M216 52q8 44 6 82M240 60q14 40 12 78" stroke="${cs}" stroke-width="3" fill="none" opacity=".5"/><path d="M146 88q50-26 108 0" stroke="${cl}" stroke-width="7" fill="none" opacity=".45" stroke-linecap="round"/>`,
   bob:`<path d="M176 46c-44 8-60 46-56 100 0 30-4 50-8 72 26 4 34-40 32-70 0-30 10-62 32-102Z" fill="${H}"/><path d="M170 48c60-20 114 14 110 98 0 30 4 50 8 72-26 4-34-40-32-70-2-40-40-60-86-100Z" fill="${H}"/><path d="M190 58c40 14 66 44 72 84" stroke="${cl}" stroke-width="4" fill="none" opacity=".7"/>`,
   coque:`<path d="M202 44c-52-2-80 34-74 98 6-34 34-50 74-66 40 16 66 32 70 66 8-64-18-100-70-98Z" fill="${H}"/><path d="M134 128c-8 30-2 48-8 72M266 128c8 30 2 48 8 72" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M200 50v24M178 52q-26 18-36 48M222 52q26 18 36 48" stroke="${cl}" stroke-width="3.5" fill="none" opacity=".6"/>`,
   rabo:`<path d="M212 42c-58-6-92 34-86 102 10-36 50-46 92-68 24 14 50 34 54 68 6-60-14-98-60-102Z" fill="${H}"/><path d="M150 84q26-24 66-30M136 124c-8 30-4 40-8 62" stroke="${cl}" stroke-width="4" fill="none" opacity=".6"/>`,
   cacheado:[[200,56,28],[168,62,26],[232,62,26],[142,82,25],[258,82,25],[128,112,22],[272,112,22],[124,142,18],[276,142,18]].map(([x,y,r],k)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><path d="M${x-r*.5} ${y}a${r*.5} ${r*.5} 0 1 1 ${r*.7} ${r*.42}" stroke="${k%2?cl:cs}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>`).join(''),
   trancas:`<path d="M202 44c-52-2-82 34-78 106 8-40 34-56 76-76 42 20 68 36 76 76 4-72-22-108-74-106Z" fill="${H}"/><path d="M200 46v28M176 52q-28 20-40 60M224 52q28 20 40 60" stroke="${cs}" stroke-width="3" fill="none" opacity=".6"/>`,
   curto:`<path d="M130 140C120 84 148 40 206 40c50 0 78 36 70 100l-8-4c0-26-8-40-22-50-34 6-70 2-90-8-12 14-18 34-18 58Z" fill="${H}"/><path d="M160 62q40-16 84 6M150 78q50 14 92 2" stroke="${cl}" stroke-width="4" fill="none" opacity=".5"/>`,
   onda:`<path d="M130 142C112 92 134 50 168 44c14-16 54-18 70-2 34 8 48 50 32 100l-6-4c0-20-4-34-14-46-14 8-30 4-38-6-14 12-34 12-44 2-18 8-28 26-30 50Z" fill="${H}"/><path d="M152 74q16-26 44-18M196 52q28-6 46 18" stroke="${cl}" stroke-width="5" fill="none" opacity=".55" stroke-linecap="round"/>`,
   crespo:[[200,50,32],[166,58,28],[234,58,28],[142,80,24],[258,80,24],[133,108,17],[267,108,17],[184,74,20],[216,74,20]].map(([x,y,r],k)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${k%3?c:mix(c,.06)}"/>`).join(''),
   lateral:`<path d="M130 144C118 88 144 42 200 40c56-2 84 38 72 104l-8-6c0-24-6-38-16-50-40 6-66-4-84-24-2 24-14 34-26 46-4 10-6 20-6 32Z" fill="${H}"/><path d="M172 60q34 26 80 22" stroke="${cl}" stroke-width="4" fill="none" opacity=".5"/>`
  }[cab];
  d(`<g class="cab">${fr}</g>`);
  if(cab==='trancas'){let s='';for(const x of [128,272]){for(let y=196,k=0;y<326;y+=17,k++)s+=`<path d="M${x-14+k*.7} ${y}q${14-k*.7} -12 ${28-k*1.4} 0 -2 18-${14-k*.7} 22-${12-k*.7}-4-${14-k*.7}-22Z" fill="${k%2?c:mix(c,.09)}" stroke="${cs}" stroke-width="1.5"/>`;s+=`<path d="M${x-8} 334q8 30 16 0Z" fill="${c}"/><rect x="${x-9}" y="328" width="18" height="9" rx="4" fill="#E0BC58"/>`}d(s)}
  if(o.oculos)d(`<g fill="#fff" fill-opacity=".14" stroke="${o.oculos}" stroke-width="5"><rect x="147" y="137" width="47" height="40" rx="17"/><rect x="206" y="137" width="47" height="40" rx="17"/><path d="M194 152q6-5 12 0" fill="none"/></g>`);
  if(o.brinco&&!h)d(`<g fill="${o.brinco===1?'#E0BC58':o.brinco}"><circle cx="131" cy="180" r="4.5"/><circle cx="131" cy="191" r="7"/><circle cx="269" cy="180" r="4.5"/><circle cx="269" cy="191" r="7"/></g>`);
  if(o.boina)d(`<path d="M122 84C104 40 158 10 212 16c56 4 84 34 70 60-10 14-32 4-58 0-36-6-74 0-102 8Z" fill="${o.boina}"/><path d="M122 84c30-10 66-14 102-8 26 4 48 14 58 0" stroke="${mix(o.boina,-.3)}" stroke-width="7" fill="none"/><path d="M204 18l4-14" stroke="${o.boina}" stroke-width="7" stroke-linecap="round"/>`);
  if(o.tiara)d(`<path d="M134 98q66-62 132 0" stroke="${o.tiara}" stroke-width="13" fill="none" stroke-linecap="round"/>`);
  d('</g></g>');
  return `<svg class="bon ${o.cara||'riso'}" viewBox="30 -50 340 930" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${S.join('')}</svg>`;
}
const CSSB=`.bon .sobrq{display:none}.bon.qual .sobrq{display:inline}.bon.qual .sobr{display:none}.bon.sim .sobr{transform:translateY(-10px)}.bon .fechado,.bon .sono,.bon .b-fala,.bon .b-oh{display:none}.bon.feliz .aberto{display:none}.bon.feliz .fechado{display:inline}.bon.sonoo .aberto .iris{display:inline}.bon.sonoo .sono{display:inline}.bon.oh .b-riso,.bon.fala .b-riso{display:none}.bon.oh .b-oh,.bon.fala .b-fala{display:inline}.bon.oh.fala .b-oh{display:none}.bon.feliz .b-riso{display:none}.bon.feliz .b-fala{display:inline}.bon.feliz.falando:not(.fala) .b-fala{display:none}.bon.feliz.falando:not(.fala) .b-riso{display:inline}`;
const XICARA='<g transform="translate(24 352)"><path d="M-20 0h40l-4 42q-16 8-32 0Z" fill="#FFFDF8"/><path d="M19 8q18 2 12 16-4 8-15 6" stroke="#FFFDF8" stroke-width="6" fill="none"/><path d="M-20 0h40l-1 9h-38Z" fill="#7a4a2b"/></g>';
const ELENCO={
 lucia:{corte:'ondas',cabelo:'#1D1720',pele:PELE[2],roupa:'vestido',cor:'#B23A48',cor2:'#FFFDF8',cor3:'#022E4C',brinco:1,olho:'#4a2a18'},
 mateo:{homem:1,corte:'curto',cabelo:'#4A2A1B',pele:PELE[2],roupa:'trico',cor:'#56061D',cor2:'#FFFDF8',cor3:'#3d4a5a',barba:.6,olho:'#5d6b2f'},
 diego:{homem:1,corte:'onda',cabelo:'#17110f',pele:PELE[1],roupa:'blazer',cor:'#C9A04A',cor2:'#FFFDF8',cor3:'#022E4C',olho:'#4a2a18'},
 sofia:{corte:'cacheado',cabelo:'#8A4B2A',pele:PELE[2],roupa:'blazer',cor:'#1F5C57',cor2:'#F8F3E8',cor3:'#33536B',brinco:1,sardas:1,olho:'#6B4024'},
 jorge:{homem:1,corte:'crespo',cabelo:'#6B4024',pele:PELE[1],roupa:'trico',cor:'#E0BC58',cor2:'#56061D',cor3:'#3b3a45',olho:'#4a2a18'},
 bia:{corte:'bob',cabelo:'#2a1712',pele:PELE[2],roupa:'trico',cor:'#669BBC',cor3:'#56061D',brinco:1,olho:'#4a2a18'},
 julia:{corte:'cacheado',cabelo:'#1b1210',pele:PELE[4],roupa:'vestido',cor:'#C9861F',cor2:'#FFFDF8',cor3:'#56061D',brinco:'#B23A48',olho:'#3b2417'},
 leo:{homem:1,corte:'lateral',cabelo:'#2a1712',pele:PELE[2],roupa:'trico',cor:'#1F5C57',cor2:'#FFFDF8',cor3:'#3d4a5a',barba:.35,olho:'#4a2a18'},
 rosa:{corte:'coque',cabelo:'#BDB7B2',pele:PELE[3],roupa:'avental',cor:'#B23A48',cor2:'#F8F3E8',oculos:'#56061D',brinco:1,olho:'#4a2a18',boca:'#A83A48'},
 recepf:{placa:1,corte:'rabo',cabelo:'#17110f',pele:PELE[3],roupa:'terno',cor:'#022E4C',cor2:'#E0BC58',brinco:1,olho:'#3b2417'},
 rafa:{homem:1,corte:'crespo',cabelo:'#4A2A1B',pele:PELE[3],roupa:'trico',cor:'#B23A48',cor2:'#E0BC58',cor3:'#3b3a45',olho:'#4a2a18'},
 george:{homem:1,corte:'crespo',cabelo:'#C2602E',pele:PELE[0],roupa:'trico',cor:'#1F5C57',cor2:'#E0BC58',cor3:'#3b3a45',olho:'#3E7A6A',sardas:1},
 lari:{corte:'ondas',cabelo:'#3B2116',pele:PELE[1],roupa:'blazer',cor:'#56061D',cor2:'#F8F3E8',cor3:'#022E4C',boina:'#022E4C',brinco:1,colar:1,pose:'segura',olho:'#5a341c',item:'<g transform="translate(-2 330) rotate(-8)"><rect x="-34" y="14" width="78" height="52" rx="5" fill="#022E4C"/><g transform="rotate(-9 -34 12)"><rect x="-34" y="-4" width="78" height="15" rx="3" fill="#F8F3E8"/><path d="M-26 11l10-15h12l-10 15ZM-2 11L8-4h12L10 11ZM22 11L32-4h12L34 11Z" fill="#022E4C"/></g><path d="M-24 32h56M-24 46h34" stroke="#F8F3E8" stroke-width="3"/></g>'},
 olivia:{corte:'bob',cabelo:'#B4552D',pele:PELE[0],roupa:'trico',cor:'#E0BC58',cor3:'#022E4C',olho:'#3E7A6A',brinco:1,sardas:1},
 harry:{homem:1,corte:'onda',cabelo:'#6B4024',pele:PELE[1],roupa:'trico',cor:'#669BBC',cor2:'#FFFDF8',cor3:'#3b3a45',barba:.28,oculos:'#3A241C',olho:'#4d7391'},
 oliver:{homem:1,corte:'lateral',cabelo:'#9C4A28',pele:PELE[0],roupa:'blazer',cor:'#33536B',cor2:'#FFFDF8',cor3:'#C9B48E',olho:'#3E7A6A'},
 amelia:{corte:'cacheado',cabelo:'#3A2017',pele:PELE[3],roupa:'vestido',cor:'#B23A48',cor2:'#F8F3E8',cor3:'#56061D',brinco:1,olho:'#4a2a18'},
 yuki:{corte:'liso',cabelo:'#1D1720',pele:PELE[0],roupa:'blazer',cor:'#8FB3C9',cor2:'#F2DADF',cor3:'#33303a',lenco:'#B23A48',olho:'#3b2417'},
 chloe:{corte:'coque',cabelo:'#D9A95B',pele:PELE[0],roupa:'blazer',cor:'#E3A9B4',cor2:'#FFFDF8',cor3:'#F8F3E8',olho:'#5c87a6',lenco:'#669BBC',brinco:1},
 luca:{homem:1,corte:'crespo',cabelo:'#241713',pele:PELE[2],roupa:'blazer',cor:'#6B7A4B',cor2:'#F8F3E8',cor3:'#2c3440',barba:.5,olho:'#4a2a18'},
 bella:{corte:'rabo',cabelo:'#4A2A1B',pele:PELE[2],roupa:'vestido',cor:'#1F5C57',cor2:'#F2DADF',brinco:1,olho:'#5d6b2f'},
 vendedor:{homem:1,corte:'curto',cabelo:'#8d8a88',pele:PELE[1],roupa:'avental',cor:'#1F5C57',cor2:'#F8F3E8',barba:.9,olho:'#4a2a18'},
 recep:{placa:1,homem:1,corte:'curto',cabelo:'#17110f',pele:PELE[4],roupa:'terno',cor:'#022E4C',cor2:'#56061D',olho:'#3b2417'}
};
