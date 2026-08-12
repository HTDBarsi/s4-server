export class RoomService {
  constructor(){this.rooms=new Map();this.nextId=1;}
  get(id){return this.rooms.get(Number(id));}
  list(){return [...this.rooms.values()].map(r=>this.public(r));}
  create(owner,options={}){const r={id:this.nextId++,owner,name:String(options.name||`Room ${this.nextId}`),mode:options.mode||'arcade',map:options.map||'tutorial',matchKey:Number(options.matchKey)||0,timeLimit:Number(options.timeLimit)||0,scoreLimit:Number(options.scoreLimit)||0,maxPlayers:Math.min(16,Math.max(1,Number(options.maxPlayers)||1)),password:options.password||null,state:'open',players:new Map([[owner,{team:0,ready:false}]])};this.rooms.set(r.id,r);return this.public(r);}
  join(id,account,password){const r=this.rooms.get(Number(id));if(!r)throw Error('room_not_found');if(r.password!==null&&r.password!==password)throw Error('invalid_room_password');if(r.players.size>=r.maxPlayers)throw Error('room_full');r.players.set(account,{team:r.players.size%2,ready:false});return this.public(r);}
  leave(id,account){const r=this.rooms.get(Number(id));if(!r)throw Error('room_not_found');r.players.delete(account);if(!r.players.size)this.rooms.delete(r.id);return r?this.public(r):null;}
  ready(id,account,value=true){const r=this.rooms.get(Number(id));if(!r?.players.has(account))throw Error('not_in_room');r.players.get(account).ready=Boolean(value);return this.public(r);}
  canBegin(id,account){const r=this.rooms.get(Number(id));if(!r)throw Error('room_not_found');if(r.owner!==Number(account))throw Error('only_room_owner_can_begin');return [...r.players.values()].every(player=>player.ready);}
  public(r){return {...r,password:undefined,players:[...r.players].map(([account,v])=>({account,...v}))};}
}
