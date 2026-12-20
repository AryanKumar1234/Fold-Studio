import { memo, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

type Section = { language?: string; body: string };

// Split in one pass, including an unfinished fence while tokens are arriving.
// Generated markup is always rendered as text, never loaded into the WebView.
export function splitReply(text: string): Section[] {
  const sections: Section[] = [];
  const lines: string[] = [];
  let language: string | undefined;
  let marker = '';
  const flush = () => {
    const body = lines.join('\n');
    if (body.trim() || language !== undefined) sections.push({language,body});
    lines.length = 0;
  };
  for (const line of text.split(/\r?\n/)) {
    if (language === undefined) {
      const start = /^\s*(`{3,}|~{3,})\s*([\w+#.-]*)[^\n]*$/.exec(line);
      if (start) {
        flush();
        marker = start[1];
        language = start[2] || 'code';
        continue;
      }
      if (/^\s*(?:<!doctype\s+html\b|<html\b)/i.test(line)) {
        flush();
        marker = '';
        language = 'html';
      }
    } else if (marker && line.trim().startsWith(marker) && !line.trim().slice(marker.length).replaceAll(marker[0],'')) {
      flush();
      language = undefined;
      continue;
    }
    lines.push(line);
    if (language && !marker && /<\/html>\s*$/i.test(line)) {
      flush();
      language = undefined;
    }
  }
  flush();
  return sections;
}

function inline(text: string) {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g).map((item,index) => {
    if (!(index % 2)) return item;
    return item[0] === '`' ? <code key={index}>{item.slice(1,-1)}</code> :
      <strong key={index}>{item.slice(2,-2)}</strong>;
  });
}

const Prose = memo(function Prose({text}:{text:string}) {
  const lines = text.trim().split('\n');
  const result:ReactNode[] = [];
  for (let i=0;i<lines.length;i++) {
    const line = lines[i];
    const heading = /^#{1,6}\s+(.+)/.exec(line);
    const item = /^\s*(\d+[.)]|[-*+])\s+(.+)/.exec(line);
    if (heading) result.push(<h3 key={i}>{inline(heading[1])}</h3>);
    else if (item) result.push(<div className="fold-item" key={i}><span>{item[1].length===1?'•':item[1]}</span><div>{inline(item[2])}</div></div>);
    else if (line.trim()) result.push(<div key={i}>{inline(line)}</div>);
    else result.push(<div key={i} className="fold-space"/>);
  }
  return <div className="fold-prose">{result}</div>;
});

const Source = memo(function Source({section}:{section:Section}) {
  const [status,setStatus] = useState('Copy code');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(section.body);
      setStatus('Copied');
    } catch {
      setStatus('Long press to copy');
    }
    setTimeout(()=>setStatus('Copy code'),1800);
  };
  return <section className="fold-code">
    <div><span>{section.language}</span>
      <button disabled={!section.body} onClick={copy}>
        {status==='Copied'?<Check size={15}/>:<Copy size={15}/>}{status}
      </button>
    </div>
    <pre tabIndex={0}><code>{section.body}</code></pre>
  </section>;
});

export const FoldReply = memo(function FoldReply({text}:{text:string}) {
  return <div className="fold-reply">{splitReply(text).map((section,i)=>
    section.language ? <Source key={i} section={section}/> : <Prose key={i} text={section.body}/>
  )}</div>;
});
