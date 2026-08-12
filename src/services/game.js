export class GameService {
  constructor(db = null) { this.db = db; this.matches = new Map(); this.nextId = 1; }
  start(room) {
    const match = { id: this.nextId++, roomId: room.id, mode: room.mode || 'arcade', map: room.map || 'tutorial', state: 'loading', stage: 1, score: 0, startedAt: new Date().toISOString(), players: room.players.map(p => ({ account: Number(p.account ?? p.accountId), team: p.team || 0, kills: 0, deaths: 0, ready: false })) };
    this.matches.set(match.id, match);
    if (this.db) {
      this.db.prepare('INSERT INTO matches(id,mode,map,state,started_at) VALUES(?,?,?,?,?)').run(match.id, match.mode, match.map, match.state, match.startedAt);
      const insert = this.db.prepare('INSERT INTO match_players(match_id,account_id,team) VALUES(?,?,?)');
      for (const player of match.players) insert.run(match.id, player.account, player.team);
    }
    return match;
  }
  byRoom(roomId) { return [...this.matches.values()].find(m => m.roomId === Number(roomId) && m.state !== 'finished'); }
  ready(id, account) { const m = this.matches.get(Number(id)); if (!m) throw Error('match_not_found'); const p = m.players.find(x => x.account === Number(account)); if (!p) throw Error('not_in_match'); p.ready = true; return m; }
  begin(id) { const m = this.matches.get(Number(id)); if (!m) throw Error('match_not_found'); m.state = 'playing'; m.startedAt = new Date().toISOString(); if (this.db) this.db.prepare('UPDATE matches SET state=?,started_at=? WHERE id=?').run(m.state, m.startedAt, m.id); return m; }
  score(id, amount = 0) { const m = this.matches.get(Number(id)); if (!m) throw Error('match_not_found'); m.score = Math.max(0, m.score + Number(amount)); return m; }
  kill(id, killer, victim) {
    const m = this.matches.get(Number(id)); if (!m) throw Error('match_not_found');
    const attacker = m.players.find(p => p.account === Number(killer)); const target = m.players.find(p => p.account === Number(victim));
    if (attacker) attacker.kills += 1; if (target) target.deaths += 1; m.score += 10;
    return m;
  }
  suicide(id, account) {
    const m = this.matches.get(Number(id)); if (!m) throw Error('match_not_found');
    const player = m.players.find(p => p.account === Number(account)); if (player) player.deaths += 1; return m;
  }
  nextStage(id) { const m = this.matches.get(Number(id)); if (!m) throw Error('match_not_found'); m.stage += 1; m.state = 'loading'; return m; }
  finish(id) {
    const m = this.matches.get(Number(id)); if (!m) throw Error('match_not_found');
    m.state = 'finished'; m.endedAt = new Date().toISOString();
    const reward = Math.max(10, 25 + Math.floor(m.score / 10));
    for (const player of m.players) player.reward = reward;
    if (this.db) {
      const tx = this.db.transaction(() => {
        this.db.prepare('UPDATE matches SET state=?,ended_at=? WHERE id=?').run(m.state, m.endedAt, m.id);
        for (const player of m.players) {
          this.db.prepare('UPDATE match_players SET kills=?,deaths=?,reward=? WHERE match_id=? AND account_id=?').run(player.kills, player.deaths, reward, m.id, player.account);
          this.db.prepare('UPDATE profiles SET experience=experience+?,pen=pen+?,level=1+CAST((experience+?)/1000 AS INTEGER) WHERE account_id=?').run(reward, reward, reward, player.account);
          this.db.prepare('INSERT INTO audit_log(account_id,action,details,created_at) VALUES(?,?,?,?)').run(player.account, 'match_reward', JSON.stringify({ matchId: m.id, reward }), new Date().toISOString());
        }
      });
      tx();
    }
    return m;
  }
}
