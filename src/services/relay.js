export class RelayHub {
  constructor(){this.players=new Map();this.rooms=new Map();}
  join(accountId,connection,roomId,nickname){const player={accountId:Number(accountId),connection,roomId:Number(roomId),nickname:String(nickname||''),hostId:this.players.size+1};this.players.set(player.accountId,player);if(!this.rooms.has(player.roomId))this.rooms.set(player.roomId,new Set());this.rooms.get(player.roomId).add(player.accountId);return player;}
  leave(accountId){const player=this.players.get(Number(accountId));if(!player)return;this.players.delete(player.accountId);const members=this.rooms.get(player.roomId);members?.delete(player.accountId);if(members?.size===0)this.rooms.delete(player.roomId);}
  broadcast(roomId,sender,payload,opcode=23){for(const id of this.rooms.get(Number(roomId))||[]){if(id!==Number(sender)){const target=this.players.get(id);target?.connection.send(opcode,payload,true);}}}
  members(roomId){return [...this.rooms.get(Number(roomId))||[]].map(id=>this.players.get(id)).filter(Boolean);}
}
