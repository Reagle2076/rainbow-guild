export type Side=0|1; // 0 orange, 1 blue
export type Move='ready'|'watch'|'step'|'rush'|'retreat'|'jab'|'charge'|'dodge'|'guard'|'hurt'|'down'|'rise'|'win'|'lose'
 |'spot'|'race'|'pickup'|'shock'|'carry'|'flee'|'counter'|'bound';
export type Mood='eager'|'calm'|'angry'|'scared'|'smug'|'surprised';
export interface Player {
 side:Side;
 x:number; y:number; z:number; yaw:number; // grounded, +z forward
 vx:number; vz:number; // actual metres/s
 move:Move; time:number; duration:number; u:number; // current move 0..1
 age:number; // total simulated seconds
 hp:number; // 0-100
 direction:number; // -1 or +1 for lateral dodge and step
 arm:0|1; // arms[arm] leading glove
 mood:Mood;
 heavy:boolean; // heavy hit on this reaction or attack
 startle?:number;
 sparkle?:number;
 flourish?:number;
 hasToy?:boolean;
}
export type Cue='ready'|'go'|'foot'|'charge'|'swing'|'hit'|'block'|'dodge'|'miss'|'land'|'rise'|'finish'|'win'
 |'found'|'pop'|'tag'|'bound';
export interface Beat {
 cue:Cue; side:Side; // acting player, for hit/block/miss attacker, finish/win winner
 x:number; y:number; z:number; // world event point, hit/block y=contact, foot y=ground
 heavy:boolean;
}
// contact at move.u=0.46 jab, 0.62 charge. Swing cue at .30 or .49.
// down reaches ground at u=.60; rise ends standing; lose begins from down.
// ready, win and lose face the camera. In the chase each player can turn
// independently to follow the toy or their chosen route.
