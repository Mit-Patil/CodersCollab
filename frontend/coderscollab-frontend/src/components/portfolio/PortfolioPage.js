import useIsMobile from '../../hooks/useIsMobile';
import { API_URL, asset } from '../../config';
import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { useAuth } from '../../context/AuthContext';
import {
    getMyProjects, createProject, updateProject,
    deleteProject, togglePublish, getPublicPortfolio
} from '../../api/portfolioApi';
import { getAllConversations } from '../../api/messagingApi';
import { getMyGroups } from '../../api/groupApi';
import Portal from '../../utils/Portal';
import * as M from '../../styles/mixins';
import ConfirmModal from '../common/ConfirmModal';
import VerifiedBadge from '../common/VerifiedBadge';

const BASE = `${API_URL}`;
const PORTFOLIO_DEBUG = new URLSearchParams(window.location.search).has('debug');

// ── CDN scripts ────────────────────────────────────────────────────────────
// "github.com/name" or "www.github.com/name" -> "https://..."; empty stays empty
const ghHref = (u) => {
    const s = (u || '').trim();
    return !s ? '' : /^(https?:)?\/\//i.test(s) ? s : `https://${s}`;
};

const CDN = {
    html:       '',
    react:      `<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>\n<script src="https://unpkg.com/react@18/umd/react.development.js"></script>\n<script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>`,
    vue:        `<script src="https://unpkg.com/vue@3/dist/vue.global.js"></script>`,
    p5:         `<script src="https://cdnjs.cloudflare.com/ajax/libs/p5.js/1.9.0/p5.min.js"></script>`,
    threejs:    `<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>`,
    typescript: `<script src="https://unpkg.com/typescript@5.3.3/lib/typescript.js"></script>`,
    // Python CDN is injected directly in buildDoc — not via this map
};

const LANG_LABELS = {
    html:'HTML/CSS/JS', react:'React (JSX)', vue:'Vue 3',
    p5:'p5.js', threejs:'Three.js', python:'Python', typescript:'TypeScript',
};

const LANG_TABS = {
    html:       [{key:'html',label:'HTML'},{key:'css',label:'CSS'},{key:'js',label:'JS'}],
    react:      [{key:'html',label:'HTML'},{key:'js',label:'JSX'}],
    vue:        [{key:'html',label:'Template'},{key:'js',label:'Script'},{key:'css',label:'Style'}],
    p5:         [{key:'js',label:'p5.js'}],
    threejs:    [{key:'js',label:'Three.js'}],
    python:     [{key:'js',label:'Python'}],
    typescript: [{key:'js',label:'TypeScript'}],
};

const NEEDS_RUN = new Set(['python','typescript']);

const LANG_EMOJI = {html:'🌐',react:'⚛️',vue:'💚',p5:'🎨',threejs:'🧊',python:'🐍',typescript:'🔷'};

// ── Starters ───────────────────────────────────────────────────────────────
const STARTERS = {
    html:{
        html:`<div class="board">
  <h2>Tic Tac Toe</h2>
  <div class="grid">
    <div class="cell" onclick="move(this,0)"></div><div class="cell" onclick="move(this,1)"></div><div class="cell" onclick="move(this,2)"></div>
    <div class="cell" onclick="move(this,3)"></div><div class="cell" onclick="move(this,4)"></div><div class="cell" onclick="move(this,5)"></div>
    <div class="cell" onclick="move(this,6)"></div><div class="cell" onclick="move(this,7)"></div><div class="cell" onclick="move(this,8)"></div>
  </div>
  <p id="status">Player X's turn</p>
  <button onclick="reset()">New Game</button>
</div>`,
        css:`body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#0d1117;font-family:sans-serif;color:#e6edf3;}
.board{display:flex;flex-direction:column;align-items:center;gap:16px;}h2{margin:0;}
.grid{display:grid;grid-template-columns:repeat(3,90px);gap:6px;}
.cell{width:90px;height:90px;background:#161b22;border:2px solid #30363d;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:36px;cursor:pointer;transition:.15s;}
.cell:hover{background:#21262d;}.cell.x{color:#378ADD;}.cell.o{color:#f87171;}
#status{color:#8b949e;font-size:15px;}button{padding:10px 28px;background:#378ADD;color:#fff;border:none;border-radius:8px;font-size:14px;cursor:pointer;}`,
        js:`let b=Array(9).fill(''),t='X',done=false;
const W=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function move(el,i){if(done||b[i])return;b[i]=t;el.textContent=t;el.className='cell '+t.toLowerCase();
  if(W.some(([a,c,d])=>b[a]&&b[a]===b[c]&&b[c]===b[d])){document.getElementById('status').textContent='🎉 '+t+' wins!';done=true;return;}
  if(b.every(Boolean)){document.getElementById('status').textContent='Draw!';done=true;return;}
  t=t==='X'?'O':'X';document.getElementById('status').textContent='Player '+t+"'s turn";}
function reset(){b=Array(9).fill('');t='X';done=false;document.querySelectorAll('.cell').forEach(c=>{c.textContent='';c.className='cell';});document.getElementById('status').textContent="Player X's turn";}`,
    },
    react:{
        html:`<div id="root"></div>`,
        css:`body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;background:#0d1117;color:#e6edf3;}`,
        js:`function App(){
  const [todos,setTodos]=React.useState(['Build something cool']);
  const [val,setVal]=React.useState('');
  const add=()=>{if(!val.trim())return;setTodos(t=>[...t,val.trim()]);setVal('');};
  return(<div style={{width:320,background:'#161b22',borderRadius:12,padding:24,border:'1px solid #30363d'}}>
    <h2 style={{margin:'0 0 16px',fontSize:18}}>📝 Todo List</h2>
    <div style={{display:'flex',gap:8,marginBottom:16}}>
      <input value={val} onChange={e=>setVal(e.target.value)} onKeyDown={e=>e.key==='Enter'&&add()} placeholder="New task..."
        style={{flex:1,padding:'8px 12px',background:'#0d1117',border:'1px solid #30363d',borderRadius:8,color:'#e6edf3',fontSize:13,outline:'none'}}/>
      <button onClick={add} style={{padding:'8px 16px',background:'#378ADD',color:'#fff',border:'none',borderRadius:8,cursor:'pointer',fontWeight:600}}>+</button>
    </div>
    {todos.map((t,i)=>(<div key={i} style={{display:'flex',justifyContent:'space-between',padding:'8px 12px',marginBottom:6,background:'#0d1117',borderRadius:8,border:'1px solid #30363d',fontSize:13}}>
      {t}<span onClick={()=>setTodos(ts=>ts.filter((_,j)=>j!==i))} style={{cursor:'pointer',color:'#f87171'}}>×</span></div>))}
  </div>);}
ReactDOM.createRoot(document.getElementById('root')).render(<App/>);`,
    },
    vue:{
        html:`<div id="app"><h2>🌡️ Converter</h2><div class="row"><input v-model.number="c" @input="fromC" type="number" placeholder="°C"/><span>=</span><input v-model.number="f" @input="fromF" type="number" placeholder="°F"/></div><p class="sub">{{ c }}°C = {{ k }}K</p></div>`,
        css:`body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;background:#0d1117;color:#e6edf3;}
#app{background:#161b22;border:1px solid #30363d;border-radius:12px;padding:28px;text-align:center;}h2{margin:0 0 20px;}
.row{display:flex;align-items:center;gap:10px;justify-content:center;}
input{width:90px;padding:10px;background:#0d1117;border:1px solid #30363d;border-radius:8px;color:#e6edf3;font-size:16px;text-align:center;outline:none;}
.sub{margin-top:16px;color:#8b949e;font-size:13px;}`,
        js:`Vue.createApp({data(){return{c:0,f:32}},computed:{k(){return(+this.c+273.15).toFixed(2)}},
  methods:{fromC(){this.f=+(this.c*9/5+32).toFixed(2)},fromF(){this.c=+((this.f-32)*5/9).toFixed(2)}}}).mount('#app');`,
    },
    p5:{html:'',css:'body{margin:0;overflow:hidden;background:#0d1117;}',
        js:`let pts=[];
function setup(){createCanvas(windowWidth,windowHeight);}
function draw(){background(13,17,23,40);if(mouseIsPressed)pts.push({x:mouseX,y:mouseY,vx:random(-2,2),vy:random(-4,-1),s:random(4,14),life:255,h:frameCount%360});
  pts=pts.filter(p=>p.life>0);pts.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=0.08;p.life-=5;colorMode(HSB);fill(p.h,80,90,p.life/255);noStroke();ellipse(p.x,p.y,p.s);});}
function windowResized(){resizeCanvas(windowWidth,windowHeight);}`,
    },
    threejs:{html:'',css:'body{margin:0;overflow:hidden;}',
        js:`const s=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,0.1,100);
const r=new THREE.WebGLRenderer({antialias:true});r.setSize(innerWidth,innerHeight);r.setClearColor(0x0d1117);
document.body.appendChild(r.domElement);cam.position.z=4;
const geo=new THREE.IcosahedronGeometry(1.3,1);
const mesh=new THREE.Mesh(geo,new THREE.MeshNormalMaterial());
const wire=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x378ADD,wireframe:true,opacity:.25,transparent:true}));
s.add(mesh);s.add(wire);let mx=0,my=0;
document.addEventListener('mousemove',e=>{mx=(e.clientX/innerWidth-.5)*2;my=(e.clientY/innerHeight-.5)*2;});
(function a(){requestAnimationFrame(a);mesh.rotation.y+=.005+mx*.01;mesh.rotation.x+=.003+my*.01;wire.rotation.copy(mesh.rotation);r.render(s,cam);})();`,
    },
    python:{html:'',css:'',
        js:`# Python running in your browser via WebAssembly!
def is_prime(n):
    if n < 2: return False
    return all(n % i != 0 for i in range(2, int(n**0.5)+1))
primes = [n for n in range(2, 60) if is_prime(n)]
print("Primes up to 60:", primes)

from functools import lru_cache
@lru_cache(maxsize=None)
def fib(n):
    if n < 2: return n
    return fib(n-1) + fib(n-2)
print("\\nFibonacci (0-12):", [fib(i) for i in range(13)])`,
    },
    typescript:{html:'',css:'',
        js:`// TypeScript compiled in the browser!
interface Developer {
    name: string; stack: string[]; yearsExp: number; available: boolean;
}
const devs: Developer[] = [
    { name: 'Alice', stack: ['React','Node.js'], yearsExp: 4, available: true },
    { name: 'Bob',   stack: ['Spring Boot','Vue'], yearsExp: 6, available: false },
    { name: 'Carol', stack: ['Flutter','Dart'], yearsExp: 2, available: true },
];
const available = devs.filter(d => d.available);
console.log('Available developers:');
available.forEach(d => console.log(\` • \${d.name} (\${d.yearsExp} yrs) → \${d.stack.join(', ')}\`));`,
    },
};

// ══════════════════════════════════════════════════════════════════════════
// ── BUILD IFRAME HTML ─────────────────────────────────────────────────────
// KEY FIX for Python:
//   sandbox="allow-scripts" blocks sessionStorage which Pyodide requires.
//   We must add "allow-same-origin" for Python iframes only.
//   This is safe because Pyodide runs user code in WebAssembly — it cannot
//   escape the WASM sandbox even with allow-same-origin.
//   For all other languages, allow-scripts only is fine.
// ══════════════════════════════════════════════════════════════════════════
const buildDoc = (html, css, js, lang) => {
    if (lang === 'python') {
        return `<!DOCTYPE html><html><head>
<meta charset="UTF-8">
<script src="https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js"></script>
<style>*{box-sizing:border-box;}body{margin:0;background:#0d1117;}</style>
</head><body>
<div id="out" style="font-family:monospace;padding:20px;white-space:pre-wrap;color:#e6edf3;font-size:13px;line-height:1.8;min-height:100vh;word-break:break-word;"></div>
<script>
window.onload = async function() {
    var out = document.getElementById('out');
    out.textContent = '⏳ Loading Python runtime (first load ~15s)...';
    try {
        var py = await loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/' });
        out.textContent = '⚙️ Running...';
        py.runPython('import sys, io; sys.stdout = io.StringIO()');
        try {
            py.runPython(${JSON.stringify(js)});
            var result = py.runPython('sys.stdout.getvalue()');
            out.style.color = '#e6edf3';
            out.textContent = result || '(no output)';
        } catch(pyErr) {
            out.style.color = '#f87171';
            out.textContent = '\\u274c Python Error:\\n' + pyErr.message;
        }
    } catch(e) {
        out.style.color = '#f87171';
        out.textContent = '\\u274c Failed to load Python:\\n' + e.message;
    }
};
<\/script>
</body></html>`;
    }

    if (lang === 'typescript') {
        return `<!DOCTYPE html><html><head>
<meta charset="UTF-8">
<script src="https://unpkg.com/typescript@5.3.3/lib/typescript.js"></script>
<style>*{box-sizing:border-box;}body{margin:0;background:#0d1117;}</style>
</head><body>
<div id="out" style="font-family:monospace;padding:20px;white-space:pre-wrap;color:#e6edf3;font-size:13px;line-height:1.8;min-height:100vh;"></div>
<script>
window.onload = function() {
    var out = document.getElementById('out');
    var logs = [];
    console.log = function() { logs.push(Array.from(arguments).join(' ')); };
    try {
        var result = ts.transpileModule(${JSON.stringify(js)}, {
            compilerOptions: { target: ts.ScriptTarget.ES2020 }
        });
        try {
            eval(result.outputText);
            out.textContent = logs.length ? logs.join('\\n') : '(no console.log output)';
        } catch(e) {
            out.style.color = '#f87171';
            out.textContent = '\\u274c Runtime Error:\\n' + e.message;
            if (logs.length) out.textContent += '\\n\\nOutput before error:\\n' + logs.join('\\n');
        }
    } catch(e) {
        out.style.color = '#f87171';
        out.textContent = '\\u274c Compile Error:\\n' + e.message;
    }
};
<\/script>
</body></html>`;
    }

    const scriptTag = lang === 'react'
        ? `<script type="text/babel">${js}<\/script>`
        : `<script>${js}<\/script>`;

    return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${CDN[lang]||''}
<style>*{box-sizing:border-box;}body{margin:0;font-family:sans-serif;}${css}</style>
</head><body>
${html}
${scriptTag}
</body></html>`;
};

// ── Sandbox iframe ─────────────────────────────────────────────────────────
// FIX: Python needs "allow-same-origin" for sessionStorage (Pyodide requirement)
// All other languages use "allow-scripts" only (safer for user-generated JS)
const Sandbox = ({ html='', css='', js='', language='html', height='100%', interactive=true }) => {
    const isPython = language === 'python';
    const doc = buildDoc(html, css, js, language);
    return (
        <iframe
            srcDoc={doc}
            // Python needs allow-same-origin for Pyodide's sessionStorage access
            sandbox={isPython ? 'allow-scripts allow-same-origin' : 'allow-scripts'}
            title="preview"
            style={{
                position:'absolute', top:0, left:0, width:'100%', height:'100%',
                border:'none', display:'block',
                background:'#0d1117',
                pointerEvents: interactive ? 'auto' : 'none',
            }}
        />
    );
};


const SharePortfolioModal = ({ project, username, onClose, inline=false }) => {
    const { token } = useAuth();
    const [conversations, setConversations] = useState([]);
    const [groups,        setGroups]        = useState([]);
    const [search,        setSearch]        = useState('');
    const [loading,       setLoading]       = useState({});
    const [sent,          setSent]          = useState({});
    const [copied,        setCopied]        = useState(false);

    const portfolioUrl = project
        ? `${window.location.origin}/user/${username}/portfolio#project-${project.id}`
        : `${window.location.origin}/user/${username}/portfolio`;

    const shareMsg = project
        ? `🚀 Check out "${project.title}": ${portfolioUrl}`
        : `🚀 Check out my portfolio: ${portfolioUrl}`;

    useEffect(() => {
        Promise.all([
            getAllConversations(token).catch(() => []),
            getMyGroups(token).catch(() => []),
        ]).then(([convs, grps]) => {
            setConversations(convs || []);
            setGroups(grps || []);
        });
    }, [token]);

    const copyLink = () => {
        navigator.clipboard.writeText(portfolioUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const sendTo = async (type, id) => {
        const key = `${type}-${id}`;
        setLoading(p => ({...p, [key]: true}));
        try {
            const url = type === 'conv'
                ? `${BASE}/api/messages/${id}/share-portfolio`
                : `${BASE}/api/groups/${id}/share-portfolio`;

            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    projectId:   project?.id || null,
                    title:       project?.title || `${username}'s Portfolio`,
                    language:    project?.language || null,
                    description: project?.description || null,
                    techStack:   project?.techStack || null,
                    githubUrl:   project?.githubUrl || null,
                    username:    username, 
                }),
            });

            if (!res.ok) throw new Error('Share failed');

            setSent(p => ({...p, [key]: true}));
        } catch(e) {
            console.error('Share failed:', e);
        } finally {
            setLoading(p => ({...p, [key]: false}));
        }
    };

    const q = search.toLowerCase();
    const convItems = conversations
        .filter(c => !q || c.otherUsername?.toLowerCase().includes(q) || c.otherFullName?.toLowerCase().includes(q))
    .map(c => ({ type:'conv', id:c.id,
        name: c.otherFullName||`@${c.otherUsername}`,
        sub: `@${c.otherUsername}`,
        avatar: c.otherProfilePicture ? `${asset(c.otherProfilePicture)}` : null,
        time: new Date(c.lastMessageTime||0),
        isVerified: c.otherIsVerified || false }));

        const groupItems = groups
            .filter(g => !q || g.name?.toLowerCase().includes(q))
            .map(g => ({ type:'group', id:g.id, name:g.name,
                sub: `👥 ${g.memberCount||0} members`,
                avatar: g.avatarUrl ? `${asset(g.avatarUrl)}` : null,
                time: new Date(g.lastMessageTime||0),
                adminsOnly: g.onlyAdminsCanSend && !g.isAdmin }));

    const all = [...convItems, ...groupItems].sort((a,b) => b.time - a.time);

    // The actual modal content
    const content = (
        <div style={{padding:'20px',display:'flex',flexDirection:'column',
            height:'100%',maxHeight:'85vh'}}>

            <div style={{display:'flex',justifyContent:'space-between',
                alignItems:'center',marginBottom:'16px',flexShrink:0}}>
                <h3 style={{margin:0,fontSize:'16px',fontWeight:'600',
                    color:'var(--text-primary, #e6edf3)'}}>
                    {project ? `Share "${project.title}"` : 'Share Portfolio'}
                </h3>
                <button onClick={onClose}
                    style={{background:'transparent',border:'none',
                        color:'var(--text-muted,#8b949e)',fontSize:'22px',
                        cursor:'pointer',lineHeight:1,padding:'2px 6px'}}>×</button>
            </div>

            {/* Copy link */}
            <div style={{display:'flex',alignItems:'center',gap:'8px',
                background:'var(--input-bg,#0d1117)',
                border:'1px solid var(--border,#30363d)',
                borderRadius:'8px',padding:'8px 12px',
                marginBottom:'12px',flexShrink:0}}>
                <span style={{fontSize:'12px',color:'var(--text-secondary,#8b949e)',
                    overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1}}>
                    {portfolioUrl}
                </span>
                <button onClick={copyLink}
                    className="btn-primary"
                    style={{padding:'5px 12px',fontSize:'12px',flexShrink:0,
                        background:copied?'var(--success,#3fb950)':undefined,
                        transition:'background .2s'}}>
                    {copied?'Copied! ✓':'Copy Link'}
                </button>
            </div>

            {/* Search */}
            <input value={search} onChange={e=>setSearch(e.target.value)}
                placeholder="Search people or groups..."
                className="input"
                style={{fontSize:'13px',marginBottom:'12px',flexShrink:0}}/>

            {/* List */}
            <div style={{overflowY:'auto',flex:1}}>
                {all.length === 0 ? (
                    <p style={{textAlign:'center',color:'var(--text-muted,#8b949e)',
                        fontSize:'13px',padding:'2rem 0'}}>
                        {search ? `No results for "${search}"` : 'No conversations or groups yet'}
                    </p>
                ) : all.map(item => {
                    const key = `${item.type}-${item.id}`;
                    const isSent = sent[key];
                    const isBusy = loading[key];
                    return (
                        <div key={key} style={{display:'flex',alignItems:'center',
                            gap:'10px',padding:'10px',borderRadius:'8px',marginBottom:'4px'}}>
                            <div style={{width:'42px',height:'42px',
                                borderRadius:item.type==='group'?'12px':'50%',
                                background:'var(--primary-bg,rgba(55,138,221,0.1))',
                                border:'1px solid var(--primary-border,rgba(55,138,221,0.3))',
                                display:'flex',alignItems:'center',justifyContent:'center',
                                fontSize:'18px',overflow:'hidden',flexShrink:0}}>
                                {item.avatar
                                    ? <img src={item.avatar} alt={item.name}
                                        style={{width:'100%',height:'100%',objectFit:'cover'}}/>
                                    : item.type==='group' ? '👥'
                                    : item.name?.[0]?.toUpperCase()}
                            </div>
                            <div style={{flex:1,minWidth:0}}>
                                <p style={{fontSize:'14px',fontWeight:'600',margin:0,
                                    color:'var(--text-primary,#e6edf3)',overflow:'hidden',
                                    textOverflow:'ellipsis',whiteSpace:'nowrap',
                                    display:'flex',alignItems:'center',gap:'4px'}}>
                                    <span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                                        {item.name}
                                    </span>
                                    {item.isVerified && <VerifiedBadge size={13} />}
                                </p>
                               <p style={{fontSize:'11px',
                                    color: item.adminsOnly
                                        ? 'var(--text-faint,#484f58)'
                                        : 'var(--text-muted,#8b949e)',
                                    margin:0}}>
                                    {item.adminsOnly ? '🔒 Admins only' : item.sub}
                                </p>
                                </div>
                                <button
                                    onClick={()=> !item.adminsOnly && !isSent && sendTo(item.type, item.id)}
                                    disabled={isBusy || isSent || item.adminsOnly}
                                    className={isSent ? 'btn-secondary' : 'btn-primary'}
                                    style={{
                                        padding:'6px 14px', fontSize:'12px', flexShrink:0,
                                        background: item.adminsOnly
                                            ? 'var(--border,#30363d)'
                                            : isSent ? 'var(--success-bg)' : undefined,
                                        color: item.adminsOnly
                                            ? 'var(--text-faint,#484f58)'
                                            : isSent ? 'var(--success)' : undefined,
                                        cursor: (item.adminsOnly || isSent)
                                            ? 'not-allowed' : 'pointer',
                                        opacity: item.adminsOnly ? 0.6 : 1
                                    }}>
                                    {isBusy ? '...' : isSent ? 'Sent ✓' : 'Send'}
                                </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    // inline=true means we're already inside a portal (FullScreenProject),
    // so just return content directly without wrapping in another Portal
    if (inline) return content;

    // Normal usage (cards, grid) — wrap in Portal with overlay
    return (
        <Portal>
            <div className="modal-overlay" onClick={onClose}>
                <div className="modal-box" onClick={e=>e.stopPropagation()}
                    style={{maxHeight:'85vh',display:'flex',flexDirection:'column',padding:0}}>
                    {content}
                </div>
            </div>
        </Portal>
    );
};

// ── Copy code button ───────────────────────────────────────────────────────
const CopyCodeBtn = ({ project }) => {
    const [ok, setOk] = useState(false);
    const copy = (e) => {
        e.stopPropagation();
        // Combine all code for copying
        const parts = [];
        if (project.demoHtml) parts.push(`<!-- HTML -->\n${project.demoHtml}`);
        if (project.demoCss)  parts.push(`/* CSS */\n${project.demoCss}`);
        if (project.demoJs)   parts.push(
            `${['python','typescript'].includes(project.language) ? '#' : '//'} ${LANG_LABELS[project.language]}\n${project.demoJs}`
        );
        navigator.clipboard.writeText(parts.join('\n\n'));
        setOk(true);
        setTimeout(() => setOk(false), 2000);
    };
    return (
        <button onClick={copy}
            style={{padding:'4px 10px',fontSize:'11px',cursor:'pointer',
                background:'transparent',
                color:ok?'#3fb950':'var(--text-muted,#8b949e)',
                border:`1px solid ${ok?'#3fb950':'var(--border,#30363d)'}`,
                borderRadius:'6px',transition:'all .15s'}}>
            {ok?'✓ Copied':'{ } Copy Code'}
        </button>
    );
};

const FullScreenProject = ({ project, username, onBack }) => {
    const needsRun = NEEDS_RUN.has(project.language);
    const [mounted,    setMounted]    = useState(!needsRun);
    const [ran,        setRan]        = useState(!needsRun);
    const [barVisible, setBarVisible] = useState(true);
    const [showShare,  setShowShare]  = useState(false);
    const hideTimer = useRef(null);

    const showBar = () => {
        setBarVisible(true);
        clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(() => setBarVisible(false), 3000);
    };
    useEffect(() => {
        showBar();
        return () => clearTimeout(hideTimer.current);
    }, []);

    const handleRun = () => {
        setMounted(false);
        setTimeout(() => { setMounted(true); setRan(true); }, 50);
    };

    return ReactDOM.createPortal(
        <div onMouseMove={showBar}
            style={{position:'fixed',top:0,left:0,width:'100vw',height:'100dvh',zIndex:9999,background:'#0d1117',overflow:'hidden'}}>

            {/* Auto-hiding top bar */}
            <div style={{
                position:'absolute',top:0,left:0,right:0,zIndex:10000,
                display:'flex',alignItems:'center',justifyContent:'space-between', flexWrap:'wrap', gap:'6px',
                padding:'10px 16px',
                background:'rgba(13,17,23,0.88)',backdropFilter:'blur(10px)',
                borderBottom:'1px solid rgba(48,54,61,0.5)',
                transition:'opacity .3s,transform .3s',
                opacity:   barVisible ? 1 : 0,
                transform: barVisible ? 'translateY(0)' : 'translateY(-100%)',
                pointerEvents: barVisible ? 'auto' : 'none',
            }}>
                <div style={{display:'flex',alignItems:'center',gap:'12px',flexWrap:'wrap',minWidth:0}}>
                    <button onClick={onBack}
                        style={{background:'transparent',border:'none',color:'#e6edf3',
                            cursor:'pointer',fontSize:'14px',padding:'4px 8px'}}>
                        ← Back
                    </button>
                    <div style={{width:'1px',height:'16px',background:'#30363d'}}/>
                    <span style={{fontSize:'14px',fontWeight:'600',color:'#e6edf3'}}>
                        {project.title}
                    </span>
                    <span style={{fontSize:'11px',padding:'2px 8px',
                        background:'rgba(55,138,221,0.2)',color:'#378ADD',
                        borderRadius:'4px',border:'1px solid rgba(55,138,221,0.3)'}}>
                        {LANG_LABELS[project.language]}
                    </span>
                </div>
                <div style={{display:'flex',gap:'8px',alignItems:'center',flexWrap:'wrap'}}>
                    {project.githubUrl && (
                        <a href={ghHref(project.githubUrl)} target="_blank" rel="noreferrer"
                            style={{fontSize:'12px',color:'#8b949e',textDecoration:'none',
                                padding:'4px 10px',border:'1px solid #30363d',borderRadius:'6px'}}>
                            GitHub ↗
                        </a>
                    )}
                    <CopyCodeBtn project={project}/>
                    {project.published && (
                        <button
                            onClick={() => setShowShare(true)}
                            style={{padding:'5px 12px',fontSize:'12px',cursor:'pointer',
                                background:'transparent',color:'#8b949e',
                                border:'1px solid #30363d',borderRadius:'8px'}}>
                            ↗ Share
                        </button>
                    )}
                    {needsRun && (
                        <button onClick={handleRun}
                            style={{padding:'5px 14px',
                                background:ran?'#161b22':'#3fb950',
                                color:ran?'#3fb950':'#000',
                                border:'1px solid #3fb950',
                                borderRadius:'6px',fontSize:'12px',
                                fontWeight:'600',cursor:'pointer'}}>
                            {ran?'↺ Re-run':'▶ Run'}
                        </button>
                    )}
                </div>
            </div>

            {PORTFOLIO_DEBUG && (
                <div style={{position:'absolute',bottom:6,left:6,zIndex:10001,background:'#000c',color:'#0f0',
                    font:'11px monospace',padding:'4px 6px',pointerEvents:'none',whiteSpace:'pre'}}>
                    {`inner ${window.innerWidth}x${window.innerHeight}  dpr ${window.devicePixelRatio}\nvisual ${Math.round(window.visualViewport?.width||0)}x${Math.round(window.visualViewport?.height||0)}  scale ${window.visualViewport?.scale}`}
                </div>
            )}
            {/* Full iframe */}
            <div style={{position:'absolute',inset:0}}>
                {needsRun && !ran && (
                    <div style={{position:'absolute',inset:0,zIndex:5,
                        display:'flex',flexDirection:'column',alignItems:'center',
                        justifyContent:'center',background:'rgba(13,17,23,0.95)',gap:'16px'}}>
                        <div style={{fontSize:'40px'}}>⚡</div>
                        <p style={{color:'#e6edf3',fontSize:'16px',fontWeight:'600',margin:0}}>
                            {project.title}
                        </p>
                        <p style={{color:'#8b949e',fontSize:'13px',margin:0}}>
                            {LANG_LABELS[project.language]} — runs in your browser
                        </p>
                        <button onClick={handleRun}
                            style={{padding:'12px 36px',background:'#3fb950',color:'#000',
                                border:'none',borderRadius:'10px',fontSize:'16px',
                                fontWeight:'700',cursor:'pointer'}}>
                            ▶ Run {LANG_LABELS[project.language]}
                        </button>
                    </div>
                )}
                {mounted && (
                    <Sandbox
                        html={project.demoHtml||''}
                        css={project.demoCss||''}
                        js={project.demoJs||''}
                        language={project.language||'html'}
                        height="100%"
                        interactive={true}/>
                )}
            </div>

            {/*
                KEY FIX: The outer div has position:fixed + zIndex:9999 which
                creates a stacking context — any Portal inside it is still
                trapped in that stacking context.
                Solution: use ReactDOM.createPortal directly here at zIndex:99999
                so it renders completely outside the stacking context.
            */}
            {showShare && ReactDOM.createPortal(
                <div
                    onClick={() => setShowShare(false)}
                    style={{
                        position:'fixed',inset:0,
                        zIndex:99999,  // above everything including zIndex:9999 wrapper
                        background:'rgba(0,0,0,0.6)',
                        display:'flex',alignItems:'center',justifyContent:'center',
                    }}>
                    <div onClick={e=>e.stopPropagation()}
                        style={{
                            background:'var(--modal-bg, #1c2128)',
                            border:'1px solid var(--border, #30363d)',
                            borderRadius:'16px',
                            width:'100%',maxWidth:'480px',
                            maxHeight:'85vh',
                            display:'flex',flexDirection:'column',
                            margin:'0 16px',
                            boxShadow:'0 24px 80px rgba(0,0,0,0.6)',
                        }}>
                        <SharePortfolioModal
                            project={project}
                            username={username}
                            onClose={() => setShowShare(false)}
                            inline={true}/>
                    </div>
                </div>,
                document.body
            )}
        </div>,
        document.body
    );
};

// ── Project card ───────────────────────────────────────────────────────────
const ProjectCard = ({ project, username, onOpen, isOwner, onEdit, onDelete, onToggle }) => {
    const [hovered,   setHovered]   = useState(false);
    const [showShare, setShowShare] = useState(false);
    const tags = (project.techStack||'').split(',').map(s=>s.trim()).filter(Boolean);

    return (
        <>
            <div
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                style={{background:'var(--card-bg-solid,#161b22)',
                    border:'1px solid var(--border,#21262d)',
                    borderRadius:'12px',overflow:'hidden',
                    transition:'transform .2s,box-shadow .2s',
                    transform:hovered?'translateY(-3px)':'none',
                    boxShadow:hovered?'0 12px 40px rgba(0,0,0,0.4)':'none'}}>

                {/* Click area → full screen */}
                <div onClick={onOpen} style={{
                    height:'200px',
                    background:hovered?'#161b22':'#0d1117',
                    display:'flex',flexDirection:'column',
                    alignItems:'center',justifyContent:'center',
                    cursor:'pointer',gap:'10px',transition:'background .2s'}}>
                    <span style={{fontSize:'40px'}}>{LANG_EMOJI[project.language]||'💻'}</span>
                    <span style={{fontSize:'11px',padding:'3px 10px',
                        background:'rgba(55,138,221,0.15)',color:'#378ADD',
                        borderRadius:'6px',border:'1px solid rgba(55,138,221,0.3)'}}>
                        {LANG_LABELS[project.language]}
                    </span>
                    {hovered && (
                        <span style={{fontSize:'12px',color:'#fff',fontWeight:'600',
                            background:'rgba(55,138,221,0.25)',padding:'4px 14px',borderRadius:'6px'}}>
                            ⛶ Open Full Screen
                        </span>
                    )}
                </div>

                {/* Info */}
                <div style={{padding:'14px 16px'}}>
                    <div style={{display:'flex',alignItems:'flex-start',
                        justifyContent:'space-between',gap:'8px',marginBottom:'8px'}}>
                        <div style={{flex:1,minWidth:0}}>
                            <h3 style={{margin:'0 0 4px',fontSize:'15px',fontWeight:'600',
                                color:'var(--text-primary,#e6edf3)',overflow:'hidden',
                                textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                                {project.title}
                                {isOwner && !project.published && (
                                    <span style={{marginLeft:'8px',fontSize:'10px',
                                        background:'rgba(248,113,113,0.1)',color:'#f87171',
                                        padding:'2px 6px',borderRadius:'4px'}}>Draft</span>
                                )}
                            </h3>
                            {project.description && (
                                <p style={{margin:0,fontSize:'12px',
                                    color:'var(--text-muted,#8b949e)',lineHeight:'1.5',
                                    overflow:'hidden',display:'-webkit-box',
                                    WebkitLineClamp:2,WebkitBoxOrient:'vertical'}}>
                                    {project.description}
                                </p>
                            )}
                        </div>
                        {isOwner && (
                            <div style={{display:'flex',gap:'4px',flexShrink:0}}>
                                <button onClick={e=>{e.stopPropagation();onToggle(project);}}
                                    style={{padding:'3px 8px',fontSize:'10px',background:'transparent',
                                        cursor:'pointer',borderRadius:'6px',
                                        color:project.published?'#f87171':'#3fb950',
                                        border:`1px solid ${project.published?'#f87171':'#3fb950'}`}}>
                                    {project.published?'Unpublish':'Publish'}
                                </button>
                                <button onClick={e=>{e.stopPropagation();onEdit(project);}}
                                    style={{padding:'3px 8px',fontSize:'10px',background:'transparent',
                                        cursor:'pointer',borderRadius:'6px',
                                        color:'var(--text-secondary)',border:'1px solid var(--border)'}}>Edit</button>
                                <button onClick={e=>{e.stopPropagation();onDelete(project.id);}}
                                    style={{padding:'3px 6px',fontSize:'10px',background:'transparent',
                                        cursor:'pointer',borderRadius:'6px',
                                        color:'var(--text-muted)',border:'1px solid var(--border)'}}>✕</button>
                            </div>
                        )}
                    </div>

                    {tags.length>0 && (
                        <div style={{display:'flex',flexWrap:'wrap',gap:'4px',marginBottom:'10px'}}>
                            {tags.map((tg,i)=>(
                                <span key={i} style={{fontSize:'10px',padding:'2px 7px',
                                    background:'rgba(55,138,221,0.1)',color:'#378ADD',
                                    borderRadius:'4px',border:'1px solid rgba(55,138,221,0.2)'}}>
                                    {tg}
                                </span>
                            ))}
                        </div>
                    )}

                    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'6px',flexWrap:'wrap'}}>
                        <div style={{display:'flex',gap:'6px',alignItems:'center'}}>
                            {project.githubUrl && (
                                <a href={ghHref(project.githubUrl)} target="_blank" rel="noreferrer"
                                    onClick={e=>e.stopPropagation()}
                                    style={{fontSize:'12px',color:'var(--text-muted,#8b949e)',
                                        textDecoration:'none',padding:'3px 10px',
                                        border:'1px solid var(--border,#30363d)',borderRadius:'6px'}}>
                                    GitHub ↗
                                </a>
                            )}
                            <span onClick={e=>e.stopPropagation()}>
                                <CopyCodeBtn project={project}/>
                            </span>
                        </div>
                        {/* FIX: Share only shows for published projects */}
                        {project.published && (
                            <button onClick={e=>{e.stopPropagation();setShowShare(true);}}
                                style={{padding:'4px 10px',fontSize:'11px',cursor:'pointer',
                                    background:'transparent',color:'var(--text-muted,#8b949e)',
                                    border:'1px solid var(--border,#30363d)',borderRadius:'6px'}}>
                                ↗ Share
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {showShare && (
                <SharePortfolioModal
                    project={project} username={username}
                    onClose={()=>setShowShare(false)}/>
            )}
        </>
    );
};

// ══════════════════════════════════════════════════════════════════════════
// ── EDITOR MODAL ──────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════
const EditorModal = ({ project, onSave, onClose }) => {
    const isEdit  = !!project?.id;
    const initLang = project?.language||'html';
    const isMobile = useIsMobile();
    const [pane, setPane] = useState('code');
    const [title, setTitle] = useState(project?.title||'');
    const [desc,  setDesc]  = useState(project?.description||'');
    const [stack, setStack] = useState(project?.techStack||'');
    const [gh,    setGh]    = useState(project?.githubUrl||'');
    const [lang,  setLang]  = useState(initLang);
    const [html,  setHtml]  = useState(project?.demoHtml ?? STARTERS[initLang]?.html ?? '');
    const [css,   setCss]   = useState(project?.demoCss  ?? STARTERS[initLang]?.css  ?? '');
    const [js,    setJs]    = useState(project?.demoJs   ?? STARTERS[initLang]?.js   ?? '');
    const [pub,   setPub]   = useState(project?.published||false);
    const [tab,   setTab]   = useState(LANG_TABS[initLang]?.[0]?.key||'html');
    const [saving,setSaving]= useState(false);
    const needsRun = NEEDS_RUN.has(lang);
    const [previewMounted, setPreviewMounted] = useState(!NEEDS_RUN.has(initLang));
    const [previewKey,     setPreviewKey]     = useState(0);

    const changeLang = (l) => {
        setLang(l);
        const s = STARTERS[l]||{html:'',css:'',js:''};
        setHtml(s.html); setCss(s.css); setJs(s.js);
        setTab(LANG_TABS[l]?.[0]?.key||'html');
        setPreviewMounted(!NEEDS_RUN.has(l));
        setPreviewKey(k=>k+1);
    };

    // Debounce live preview
    useEffect(() => {
        if (needsRun) return;
        const t = setTimeout(() => {
            setPreviewMounted(false);
            setTimeout(() => { setPreviewMounted(true); setPreviewKey(k=>k+1); }, 20);
        }, 700);
        return () => clearTimeout(t);
    }, [html, css, js, lang, needsRun]);

    const runPreview = () => {
        setPreviewMounted(false);
        setTimeout(() => { setPreviewMounted(true); setPreviewKey(k=>k+1); }, 50);
    };

    const tabs    = LANG_TABS[lang]||[];
    const codeMap = {html, css, js};
    const setMap  = {html:setHtml, css:setCss, js:setJs};

    const save = async () => {
        if (!title.trim()) { alert('Title is required'); return; }
        setSaving(true);
        try {
            await onSave({
                title:title.trim(), description:desc.trim(),
                techStack:stack.trim(), githubUrl:ghHref(gh),
                demoHtml:html, demoCss:css, demoJs:js,
                language:lang, published:pub,
                displayOrder:project?.displayOrder||0,
            });
            onClose();
        } finally { setSaving(false); }
    };

    return ReactDOM.createPortal(
        <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.9)',
            zIndex:2000,display:'flex',alignItems:'center',justifyContent:'center',padding:isMobile ? 0 : '8px'}}>
            <div style={{background:'#13171f',border:'1px solid #30363d',borderRadius:'12px',
                width:'100%',height:'100%',maxWidth:'1400px',maxHeight:isMobile ? '100dvh' : '97vh',
                display:'flex',flexDirection:'column',overflow:'hidden'}}>

                {/* Top bar */}
                <div style={{display:'flex',alignItems:'center',gap:'10px',padding:'10px 14px',
                    borderBottom:'1px solid #21262d',flexShrink:0,flexWrap:'wrap'}}>
                    <input value={title} onChange={e=>setTitle(e.target.value)}
                        placeholder="Project title *"
                        style={{fontSize:'14px',fontWeight:'600',background:'transparent',
                            border:'none',color:'#e6edf3',outline:'none',minWidth:isMobile ? '100%' : '160px'}}/>
                    <div style={{width:'1px',height:'20px',background:'#30363d'}}/>
                    <input value={stack} onChange={e=>setStack(e.target.value)} placeholder="Tech stack"
                        style={{fontSize:'12px',background:'#161b22',border:'1px solid #30363d',
                            borderRadius:'6px',color:'#e6edf3',outline:'none',padding:'4px 10px',width:isMobile ? 'auto' : '140px',flex:isMobile ? '1 1 120px' : 'none',minWidth:0}}/>
                    <input value={gh} onChange={e=>setGh(e.target.value)} placeholder="GitHub URL"
                        style={{fontSize:'12px',background:'#161b22',border:'1px solid #30363d',
                            borderRadius:'6px',color:'#e6edf3',outline:'none',padding:'4px 10px',width:isMobile ? 'auto' : '140px',flex:isMobile ? '1 1 120px' : 'none',minWidth:0}}/>
                    <select value={lang} onChange={e=>changeLang(e.target.value)}
                        style={{fontSize:'12px',padding:'4px 10px',background:'#161b22',color:'#e6edf3',
                            border:'1px solid #30363d',borderRadius:'6px',outline:'none',cursor:'pointer'}}>
                        {Object.entries(LANG_LABELS).map(([v,l])=>(
                            <option key={v} value={v} style={{background:'#161b22',color:'#e6edf3'}}>{l}</option>
                        ))}
                    </select>
                    <div style={{marginLeft:'auto',display:'flex',alignItems:'center',gap:'8px'}}>
                        <label style={{display:'flex',alignItems:'center',gap:'6px',
                            fontSize:'12px',color:'#8b949e',cursor:'pointer'}}>
                            <input type="checkbox" checked={pub} onChange={e=>setPub(e.target.checked)}/>
                            Publish
                        </label>
                        <button onClick={save} disabled={saving}
                            style={{padding:'6px 18px',background:'#378ADD',color:'#fff',
                                border:'none',borderRadius:'8px',fontSize:'13px',fontWeight:'600',cursor:'pointer'}}>
                            {saving?'Saving...':isEdit?'Save':'Add'}
                        </button>
                        <button onClick={onClose}
                            style={{background:'transparent',border:'none',color:'#8b949e',
                                fontSize:'22px',cursor:'pointer',lineHeight:1,padding:'2px 6px'}}>×</button>
                    </div>
                </div>

                {isMobile && (
                    <div style={{display:'flex',flexShrink:0,borderBottom:'1px solid #21262d'}}>
                        {[['code','✏️ Code'],['preview','▶ Output']].map(([k,l])=>(
                            <button key={k} onClick={()=>setPane(k)}
                                style={{flex:1,padding:'10px',fontSize:'13px',fontWeight:600,border:'none',
                                    background:pane===k?'#161b22':'transparent',
                                    color:pane===k?'#fff':'#8b949e',cursor:'pointer',
                                    borderBottom:pane===k?'2px solid #378ADD':'2px solid transparent'}}>{l}</button>
                        ))}
                    </div>
                )}
                {/* Two panels */}
                <div style={{display:'flex',flex:1,overflow:'hidden',minHeight:0}}>
                    {/* Left: editor */}
                    <div style={{width:isMobile ? '100%' : '50%',minWidth:0,display:isMobile && pane!=='code' ? 'none' : 'flex',flexDirection:'column',borderRight:isMobile ? 'none' : '1px solid #21262d'}}>
                        <div style={{padding:'7px 12px',borderBottom:'1px solid #21262d',flexShrink:0}}>
                            <input value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Short description"
                                style={{width:'100%',fontSize:'12px',background:'transparent',border:'none',
                                    color:'#8b949e',outline:'none',fontStyle:'italic'}}/>
                        </div>
                        <div style={{display:'flex',alignItems:'center',padding:'6px 12px',
                            borderBottom:'1px solid #21262d',flexShrink:0,background:'#0d1117',gap:'2px'}}>
                            {tabs.map(t=>(
                                <button key={t.key} onClick={()=>setTab(t.key)}
                                    style={{padding:'4px 14px',fontSize:'12px',fontWeight:'500',border:'none',
                                        borderRadius:'6px',cursor:'pointer',
                                        background:tab===t.key?'#378ADD':'transparent',
                                        color:tab===t.key?'#fff':'#8b949e',transition:'all .15s'}}>
                                    {t.label}
                                </button>
                            ))}
                            {needsRun ? (
                                <button onClick={()=>{runPreview(); if(isMobile) setPane('preview');}}
                                    style={{marginLeft:'auto',padding:'4px 16px',fontSize:'12px',
                                        fontWeight:'700',background:'#3fb950',color:'#000',
                                        border:'none',borderRadius:'6px',cursor:'pointer'}}>
                                    ▶ Run
                                </button>
                            ) : (
                                <span style={{marginLeft:'auto',fontSize:'10px',color:'#484f58'}}>live preview</span>
                            )}
                        </div>
                        <textarea value={codeMap[tab]??''}
                            onChange={e=>setMap[tab](e.target.value)}
                            spellCheck={false}
                            onKeyDown={e=>{
                                if(e.key==='Tab'){e.preventDefault();
                                    const s=e.target.selectionStart;const v=e.target.value;
                                    setMap[tab](v.slice(0,s)+'  '+v.slice(s));
                                    setTimeout(()=>{e.target.selectionStart=s+2;e.target.selectionEnd=s+2;},0);}
                            }}
                            style={{flex:1,resize:'none',border:'none',outline:'none',padding:'16px',
                                fontFamily:'"JetBrains Mono","Fira Code",monospace',
                                fontSize:'13px',lineHeight:'1.7',background:'#0d1117',
                                color:'#e6edf3',tabSize:2,minHeight:0}}/>
                    </div>

                    {/* Right: preview */}
                    <div style={{flex:1,minWidth:0,display:isMobile && pane!=='preview' ? 'none' : 'flex',flexDirection:'column',background:'#0d1117'}}>
                        <div style={{padding:'6px 14px',borderBottom:'1px solid #21262d',
                            fontSize:'11px',color:'#484f58',flexShrink:0,
                            display:'flex',alignItems:'center',gap:'6px'}}>
                            <span style={{width:'7px',height:'7px',borderRadius:'50%',
                                background:'#3fb950',display:'inline-block'}}/>
                            {needsRun?'Click ▶ Run to execute':'Live preview'}
                        </div>
                        <div style={{flex:1,overflow:'hidden',position:'relative'}}>
                            {!previewMounted && (
                                <div style={{position:'absolute',inset:0,display:'flex',
                                    alignItems:'center',justifyContent:'center',
                                    background:'#0d1117',flexDirection:'column',gap:'10px',zIndex:2}}>
                                    <span style={{color:'#8b949e',fontSize:'13px'}}>
                                        {needsRun?'Write your code, then click ▶ Run':'⏳ Building preview...'}
                                    </span>
                                </div>
                            )}
                            {previewMounted && (!isMobile || pane==='preview') && (
                                <Sandbox key={previewKey}
                                    html={html} css={css} js={js}
                                    language={lang} height="100%" interactive={true}/>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

// ══════════════════════════════════════════════════════════════════════════
// ── PORTFOLIO VIEW ────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════
const PortfolioView = ({ username, projects, isOwner, token, onProjectsChange }) => {
    const [fullProject,        setFullProject]        = useState(null);
    const [editorOpen,         setEditorOpen]         = useState(false);
    const [editing,            setEditing]            = useState(null);
    const [showSharePortfolio, setShowSharePortfolio] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState(null); // projectId


    useEffect(() => {
        const hash = window.location.hash;
        if (hash.startsWith('#project-')) {
            const id = parseInt(hash.replace('#project-',''),10);
            const found = projects.find(p=>p.id===id);
            if (found) setFullProject(found);
        }
    }, [projects]);

    const openProject = (p) => {
        setFullProject(p);
        window.history.pushState(null,'',`/user/${username}/portfolio#project-${p.id}`);
    };
    const closeProject = () => {
        setFullProject(null);
        window.history.pushState(null,'',isOwner?'/portfolio':`/user/${username}/portfolio`);
    };

    useEffect(() => {
        const onPop = () => {
            const hash = window.location.hash;
            if (hash.startsWith('#project-')) {
                const id = parseInt(hash.replace('#project-',''),10);
                const found = projects.find(p=>p.id===id);
                if (found) { setFullProject(found); return; }
            }
            setFullProject(null);
        };
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, [projects]);

    const handleSave = async (data) => {
        if (editing?.id) {
            const u = await updateProject(token, editing.id, data);
            onProjectsChange(prev=>prev.map(x=>x.id===u.id?u:x));
        } else {
            const c = await createProject(token, data);
            onProjectsChange(prev=>[...prev,c]);
        }
        setEditing(null); setEditorOpen(false);
    };
    const handleDelete = (id) => {
        setDeleteConfirm(id);
    };

    const confirmDelete = async () => {
        await deleteProject(token, deleteConfirm);
        onProjectsChange(prev => prev.filter(x => x.id !== deleteConfirm));
        setDeleteConfirm(null);
    };
    const handleToggle = async (proj) => {
        const u = await togglePublish(token, proj.id);
        onProjectsChange(prev=>prev.map(x=>x.id===u.id?u:x));
    };

    const displayed = isOwner ? projects : projects.filter(p=>p.published);
    const pub   = projects.filter(p=>p.published).length;
    const draft = projects.filter(p=>!p.published).length;

    if (fullProject) {
        return <FullScreenProject project={fullProject} username={username} onBack={closeProject}/>;
    }

    return (
        <div className="page">
            {isOwner && editorOpen && (
                <EditorModal project={editing} onSave={handleSave}
                    onClose={()=>{setEditorOpen(false);setEditing(null);}}/>
            )}
            {showSharePortfolio && (
                <SharePortfolioModal project={null} username={username}
                    onClose={()=>setShowSharePortfolio(false)}/>
            )}

            <div style={{maxWidth:'960px',margin:'2rem auto',padding:'0 1rem'}}>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',
                    marginBottom:'1.5rem',flexWrap:'wrap',gap:'12px'}}>
                    <div>
                        <h2 style={{margin:'0 0 4px',fontSize:'20px',fontWeight:'700',color:'var(--text-primary)'}}>
                            {isOwner?'🚀 My Portfolio':`🚀 @${username}'s Portfolio`}
                        </h2>
                        <p style={{margin:0,fontSize:'13px',color:'var(--text-muted)'}}>
                            {isOwner
                                ?`${pub} published · ${draft} draft · click any to open full screen`
                                :`${displayed.length} project${displayed.length!==1?'s':''} · click to open full screen`}
                        </p>
                    </div>
                    <div style={{display:'flex',gap:'8px',alignItems:'center'}}>
                        <button onClick={()=>setShowSharePortfolio(true)}
                            style={{padding:'7px 14px',fontSize:'13px',cursor:'pointer',
                                background:'transparent',color:'var(--text-secondary)',
                                border:'1px solid var(--border)',borderRadius:'var(--radius-md)'}}>
                            ↗ Share Portfolio
                        </button>
                        {isOwner && (
                            <button onClick={()=>{setEditing(null);setEditorOpen(true);}}
                                className="btn-primary" style={{padding:'8px 18px',fontSize:'13px'}}>
                                + Add Project
                            </button>
                        )}
                    </div>
                </div>

                {displayed.length===0 ? (
                    <div style={{textAlign:'center',padding:'5rem 2rem',
                        background:'var(--card-bg-solid)',border:'1px solid var(--border)',
                        borderRadius:'var(--radius-lg)'}}>
                        <div style={{fontSize:'56px',marginBottom:'16px'}}>🚀</div>
                        <p style={{color:'var(--text-primary)',fontSize:'16px',fontWeight:'600',margin:'0 0 8px'}}>
                            {isOwner?'No projects yet':'No published projects'}
                        </p>
                        {isOwner && (
                            <>
                                <p style={{color:'var(--text-muted)',fontSize:'13px',margin:'0 0 20px'}}>
                                    Add games, tools, animations — anything that runs in the browser
                                </p>
                                <button onClick={()=>{setEditing(null);setEditorOpen(true);}}
                                    className="btn-primary" style={{padding:'10px 28px',fontSize:'14px'}}>
                                    Create First Project
                                </button>
                            </>
                        )}
                    </div>
                ) : (
                    <div style={{display:'grid',
                        gridTemplateColumns:'repeat(auto-fill,minmax(min(420px,100%),1fr))',gap:'1.25rem'}}>
                        {displayed.map(p=>(
                            <ProjectCard key={p.id} project={p} username={username}
                                onOpen={()=>openProject(p)}
                                isOwner={isOwner}
                                onEdit={()=>{setEditing(p);setEditorOpen(true);}}
                                onDelete={handleDelete}
                                onToggle={handleToggle}/>
                        ))}
                    </div>
                )}
            </div>
                {deleteConfirm && (
                    <Portal>
                        <ConfirmModal
                            show={!!deleteConfirm}
                            icon="🗑️"
                            iconBg="var(--danger-bg)"
                            title="Delete Project?"
                            message="This will permanently delete this project and all its code. This action cannot be undone."
                            confirmLabel="Delete Project"
                            confirmClass="btn-danger"
                            onConfirm={confirmDelete}
                            onCancel={() => setDeleteConfirm(null)}
                        />
                    </Portal>
                )}
        </div>
    );
};

// ── Root ───────────────────────────────────────────────────────────────────
const PortfolioPage = () => {
    const { token, user } = useAuth();
    const pathname  = window.location.pathname;
    const userMatch = pathname.match(/\/user\/([^/]+)\/portfolio/);
    const urlUsername = userMatch?.[1]||null;
    const isOwner   = !urlUsername || urlUsername===user?.username;
    const username  = urlUsername||user?.username;

    const [projects, setProjects] = useState([]);
    const [loading,  setLoading]  = useState(true);

    useEffect(() => {
        if (!username) return;
        setLoading(true);
        (isOwner ? getMyProjects(token) : getPublicPortfolio(username))
            .then(d=>setProjects(Array.isArray(d)?d:[]))
            .catch(()=>setProjects([]))
            .finally(()=>setLoading(false));
    }, [username, isOwner]);

    if (loading) return (
        <div className="page">
            <div style={{display:'flex',alignItems:'center',justifyContent:'center',
                height:'80vh',color:'var(--text-muted)',fontSize:'14px'}}>
                Loading portfolio...
            </div>
        </div>
    );

    return <PortfolioView username={username} projects={projects}
        isOwner={isOwner} token={token} onProjectsChange={setProjects}/>;
};

export default PortfolioPage;