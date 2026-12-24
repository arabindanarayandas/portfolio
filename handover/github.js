/* One repository per person holds every project, each in its own folder. */
const GH = {
  c: store.get('gh'),
  async call(path, o = {}, token = this.c?.token) {
    let r; try { r = await fetch('https://api.github.com' + path, { cache: 'no-store', ...o, body: o.body && JSON.stringify(o.body), headers: { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', ...(token ? { authorization: 'Bearer ' + token } : {}) } }); } catch { throw new Friendly('Couldn’t reach GitHub. Check your internet and try again.'); }
    if (r.ok) return r.status === 204 ? {} : r.json();
    let j = {}; try { j = await r.json(); } catch {}
    const e = new Friendly(r.status === 401 ? 'GitHub didn’t accept this key. It may have expired. Connect again.' : r.status === 429 || /rate limit/i.test(j.message) ? 'GitHub is asking us to slow down. Wait a few minutes and try again.' : `GitHub said: ${j.message || 'error ' + r.status}${j.errors?.[0]?.message ? ' ' + j.errors[0].message : ''}`); e.status = r.status; throw e;
  },
  newRepo: n => 'https://github.com/new?' + new URLSearchParams({ name: n, visibility: 'public', description: 'Demos and build notes, made with Handover' }),
  newKey: () => 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'Handover', description: 'Lets Handover publish demos to one repository', expires_in: '90', contents: 'write', pages: 'write', administration: 'write', issues: 'write' }),
  async connect(token, name) {
    token = token.trim(); name = name.trim().replace(/^.*github\.com\//, '').replace(/\.git$/, ''); const u = await this.call('/user', {}, token), full = name.includes('/') ? name : `${u.login}/${name}`; let r;
    try { r = await this.call('/repos/' + full, {}, token); } catch (e) {
      if (e.status !== 404) throw e;
      try { r = await this.call('/user/repos', { method: 'POST', body: { name: full.split('/')[1], description: 'Demos and build notes, made with Handover', auto_init: false } }, token); } catch { throw new Friendly(`GitHub can’t find “${full}” with this key. Create the repository first, then make sure the key is allowed to use it.`); }
    }
    if (r.private) throw new Friendly(`“${r.full_name}” is private. A live link needs a public repository, unless you pay for GitHub. Make it public, or use another name.`);
    if (r.permissions && !r.permissions.push) throw new Friendly(`This key can read “${r.full_name}” but not change it. Check that Contents is set to Read and write.`);
    await this.mine(r.full_name, token, r); this.c = { token, repo: r.full_name, login: r.owner.login }; store.set('gh', this.c);
  },
  disconnect() { this.c = null; store.set('gh', null); },
  /* Never write into a repository that already holds someone's other work */
  async mine(repo, token, r) {
    let root; try { root = await this.call(`/repos/${repo}/contents/`, {}, token); } catch (e) { if (e.status === 404) return false; throw e; }
    const names = root.map(x => x.name).filter(n => !/^(readme(\.md)?|license(\.md)?|\.gitignore)$/i.test(n));
    if (names.length && !names.includes('handover-projects.json')) throw new Friendly(`“${repo}” already has other files in it. Use a new, empty repository so nothing gets mixed up.`); return true;
  },
  slug: t => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'project',
  async file(path) { try { const j = await this.call(`/repos/${this.c.repo}/contents/${path}`); return new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\s/g, '')), c => c.charCodeAt())); } catch (e) { if (e.status === 404) return null; throw e; } },
  /* All files in one commit, so the site rebuilds once and is never half updated */
  async commit(files, message) {
    const R = `/repos/${this.c.repo}`, b = (await this.call(R)).default_branch || 'main'; let ref;
    try { ref = await this.call(`${R}/git/ref/heads/${b}`); } catch (e) {
      if (e.status !== 409 && e.status !== 404) throw e;
      await this.call(`${R}/contents/.nojekyll`, { method: 'PUT', body: { message: 'Start', content: 'Cg==', branch: b } }); ref = await this.call(`${R}/git/ref/heads/${b}`);
    }
    const base = ref.object.sha, tree = (await this.call(`${R}/git/commits/${base}`)).tree.sha;
    const t = await this.call(`${R}/git/trees`, { method: 'POST', body: { base_tree: tree, tree: Object.entries(files).map(([path, content]) => ({ path, mode: '100644', type: 'blob', ...(content === null ? { sha: null } : { content }) })) } });
    const c = await this.call(`${R}/git/commits`, { method: 'POST', body: { message, tree: t.sha, parents: [base] } });
    await this.call(`${R}/git/refs/heads/${b}`, { method: 'PATCH', body: { sha: c.sha } }); return { sha: c.sha, branch: b };
  },
  async pages() { try { return await this.call(`/repos/${this.c.repo}/pages`); } catch (e) { if (e.status === 404) return null; throw e; } },
  async page(p) { const g = async f => (await fetch(f)).text(); let [v, js, css] = await Promise.all(['view.html', 'shared.js', 'shared.css'].map(g)); const put = (a, b) => { v = v.split(a).join(b); }; put('<link rel="stylesheet" href="shared.css">', `<style>${css}</style>`); put('<script src="shared.js"></script>', `<script>${js}</script>`); put('type="application/json">null<', `type="application/json">${JSON.stringify(shareable(p)).replace(/</g, '\\u003c')}<`); put('<title>Handover</title>', `<title>${esc(p.plan.title)}</title>`); return v; },
  home(list, login) { return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(login)}’s demos</title><meta name="robots" content="noindex"><style>:root{color-scheme:light dark}body{margin:0;background:light-dark(#dff1f7,#06222e);color:light-dark(#06222e,#e6f5fa);font:17px/1.5 system-ui,sans-serif;padding:clamp(28px,7vw,90px) max(6vw,18px)}h1{font-size:clamp(30px,5vw,50px);line-height:1.1;font-weight:600;margin:0 0 28px}a{display:block;max-width:760px;padding:18px 0;border-top:1px solid light-dark(#a9ccd8,#24505f);color:inherit;text-decoration:none}a b{font-size:21px;display:block}a:hover b{text-decoration:underline}</style></head><body><h1>${esc(login)}’s demos</h1>${list.map(x => `<a href="./${esc(x.slug)}/"><b>${esc(x.title)}</b>${esc(x.goal)}</a>`).join('')}</body></html>`; },
  async publish(p, say) {
    say('Checking your GitHub repository'); await this.mine(this.c.repo);
    let list = []; try { list = JSON.parse(await this.file('handover-projects.json') || '[]'); } catch {}
    let s = p.pub?.repo === this.c.repo ? p.pub.slug : ''; if (!s) { const b = this.slug(p.plan.title); s = b; for (let i = 2; list.some(x => x.slug === s && x.id !== p.id); i++) s = b + '-' + i; }
    let site = await this.pages(); const guess = site?.html_url || `https://${this.c.login.toLowerCase()}.github.io/${this.c.repo.split('/')[1]}/`;
    p.pub = { ...(p.pub?.repo === this.c.repo ? p.pub : {}), repo: this.c.repo, slug: s, url: guess.replace(/\/?$/, '/') + s + '/' };
    list = [{ id: p.id, slug: s, title: p.plan.title, goal: p.plan.goal, at: Date.now() }, ...list.filter(x => x.id !== p.id)];
    say('Saving the demo, rules and tasks');
    const c = await this.commit({ '.nojekyll': '\n', 'handover-projects.json': JSON.stringify(list, null, 1), 'index.html': this.home(list, this.c.login), [`${s}/index.html`]: await this.page(p), [`${s}/brief.md`]: briefOf(p), [`${s}/demo-code.txt`]: htmlOf(p) }, `Publish ${p.plan.title}`);
    if (!site) { say('Turning on your website'); for (let i = 0; ; i++) try { site = await this.call(`/repos/${this.c.repo}/pages`, { method: 'POST', body: { build_type: 'legacy', source: { branch: c.branch, path: '/' } } }); break; } catch (e) { if (e.status === 409) { site = await this.pages(); break; } if (e.status === 403) throw new Friendly('The key can’t turn on the website. Make a new key with Pages and Administration set to Read and write.'); if (i > 2) throw e; await wait(2500); } if (site?.html_url) p.pub.url = site.html_url.replace(/\/?$/, '/') + s + '/'; }
    p.pub.at = Date.now(); p.pub.version = p.cur; p.pub.stamp = stampOf(p); say('GitHub is putting it online. This often takes about a minute');
    for (let i = 0; i < 45; i++) { await wait(4000); let b; try { b = await this.call(`/repos/${this.c.repo}/pages/builds/latest`); } catch { continue; } if (b.status === 'errored') throw new Friendly('GitHub couldn’t put the page online: ' + (b.error?.message || 'unknown reason') + '. Publish again.'); if (b.status === 'built' && b.commit === c.sha) { p.pub.live = true; return; } }
    p.pub.live = false;
  },
  async makeTasks(p, repo, say) {
    const t = tasksOf(p); p.pub ??= {}; if (p.pub.taskRepo !== repo) { p.pub.taskRepo = repo; p.pub.issues = {}; } p.pub.issues ??= {}; let n = 0;
    for (const x of t) { if (p.pub.issues[x.id]) continue; say(`Adding task ${++n}`); try { const i = await this.call(`/repos/${repo}/issues`, { method: 'POST', body: { title: x.title, body: `${x.detail ? x.detail + '\n\n' : ''}Part of **${p.plan.title}**. ${p.pub.url ? `See it working: ${p.pub.url}` : ''}\n\n<!-- handover:${p.id} -->` } }); p.pub.issues[x.id] = i.number; } catch (e) { if (e.status === 403 || e.status === 404) throw new Friendly(`This key can’t add tasks to “${repo}”. Allow that repository on the key, or use ${this.c.repo}.`); if (e.status === 410) throw new Friendly(`Issues are turned off in “${repo}”. Turn them on in its settings.`); throw e; } await wait(1100); }
    return n;
  },
  async replies(p) { const l = await this.call(`/repos/${p.pub.repo}/issues?state=open&per_page=100`); const pre = `[${p.plan.title}]`; return l.filter(i => !i.pull_request && i.title.startsWith(pre)).map(i => ({ n: i.number, who: i.user.login, title: i.title.slice(pre.length).trim() || 'Question', body: (i.body || '').slice(0, 1500), url: i.html_url })); },
  async reply(p, n, text) { await this.call(`/repos/${p.pub.repo}/issues/${n}/comments`, { method: 'POST', body: { body: text } }); await this.call(`/repos/${p.pub.repo}/issues/${n}`, { method: 'PATCH', body: { state: 'closed' } }); },
  async setDomain(d) { await this.commit({ CNAME: d || null }, d ? 'Use ' + d : 'Remove own address'); await this.call(`/repos/${this.c.repo}/pages`, { method: 'PUT', body: { cname: d || null } }); }
};
const wait = ms => new Promise(r => setTimeout(r, GH.fast ? 5 : ms));
const stampOf = p => JSON.stringify([p.cur, p.ans, p.own, p.plan.title]);

/* ---------- Own address ---------- */
const DNS = {
  parse(s) { const d = s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/\.$/, ''); if (!/^(?!-)([a-z0-9-]{1,63}\.)+[a-z]{2,}$/.test(d)) return null; const p = d.split('.'), n = /^(co|com|org|net|ac|gov|edu|firm|gen|ind)$/.test(p.at(-2)) && p.at(-1).length === 2 && p.length > 2 ? 3 : 2; return { full: d, base: p.slice(-n).join('.'), sub: p.slice(0, -n).join('.'), tld: p.slice(-n + 1).join('.') }; },
  /* Only registries we know answer honestly. For anything else we say we can't tell. */
  reg: { com: 'https://rdap.verisign.com/com/v1/', net: 'https://rdap.verisign.com/net/v1/', org: 'https://rdap.publicinterestregistry.org/rdap/', dev: 'https://pubapi.registry.google/rdap/', app: 'https://pubapi.registry.google/rdap/', ai: 'https://rdap.identitydigital.services/rdap/', io: 'https://rdap.identitydigital.services/rdap/', in: 'https://rdap.nixiregistry.in/rdap/' },
  async taken(base, tld) { const u = this.reg[tld] || (/\.in$/.test(tld) ? this.reg.in : null); if (!u) return null; try { const r = await fetch(u + 'domain/' + base); return r.ok ? true : r.status === 404 ? false : null; } catch { return null; } },
  async look(name, type) { const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`); return ((await r.json()).Answer || []).map(a => a.data.replace(/\.$/, '').toLowerCase()); },
  ips: ['185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'],
  records: (d, login) => d.sub ? [['CNAME', d.sub, login.toLowerCase() + '.github.io']] : DNS.ips.map(i => ['A', '@', i]),
  async points(d, login) { try { return d.sub ? (await this.look(d.full, 'CNAME')).includes(login.toLowerCase() + '.github.io') : (await this.look(d.full, 'A')).some(i => this.ips.includes(i)); } catch { return null; } }
};
