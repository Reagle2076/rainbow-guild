import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {clamp} from './shared';

export type Expression='happy'|'wonder'|'relaxed'|'curious'|'joy'|'effort'
  |'smirk'|'scared'|'angry'|'straining'|'ouch'|'sad';

// UVs follow the sculpted cheeks. The eyebrow, lid, iris and mouth can all
// move independently without any need to swap the head mesh.
export function makeFace(parent:T.Group,blue=false,expedition=false,rival=false){
 const sheet=document.createElement('canvas');
 const scale=expedition?.5:1;
 sheet.width=512*scale;sheet.height=448*scale;
 const g=sheet.getContext('2d')!;
 if(expedition)g.scale(scale,scale);
 const texture=new T.CanvasTexture(sheet);
 texture.colorSpace=T.SRGBColorSpace;
 // The village is viewed from farther away. Keep mipmaps for stable eyes when zoomed out.
 if(!expedition)texture.anisotropy=4;
 const shape=new RoundedBoxGeometry(.899,.806,.694,expedition?5:6,.301);
 const v=shape.getAttribute('position'),uv=shape.getAttribute('uv');
 for(let i=0;i<v.count;i++){
   uv.setXY(i,v.getX(i)/.899+.5,v.getY(i)/.806+.5);
   const jaw=Math.max(0,-v.getY(i)/.403);
   v.setY(i,v.getY(i)+.08*jaw*jaw*(v.getX(i)/.45)**2);
 }
 shape.computeVertexNormals();
 const face=new T.Mesh(shape,new T.MeshLambertMaterial({
   map:texture,color:0xdfdbd9,emissiveMap:texture,emissive:0xb4a9a7
 }));
 face.position.set(0,.391,.18);parent.add(face);

 const ink=rival?'#220e27':blue?'#171936':'#391f2b';
 function oval(x:number,y:number,rx:number,ry:number,color:string|CanvasGradient){
   g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill()
 }
 function arc(x1:number,y1:number,cx:number,cy:number,x2:number,y2:number,width:number,color=ink){
   g.beginPath();g.lineWidth=width;g.lineCap='round';g.strokeStyle=color;
   g.moveTo(x1,y1);g.quadraticCurveTo(cx,cy,x2,y2);g.stroke()
 }
 const base=g.createLinearGradient(0,0,0,448);
 base.addColorStop(0,'#e88d62');base.addColorStop(.38,'#ffce94');
 base.addColorStop(.55,'#ffe0b0');base.addColorStop(.9,'#ffdaae');base.addColorStop(1,'#ffbb90');
 function mask(){
   // Mirrored halves meet over the nose. Keep the lower cheek clear for
   // the animated mouth, and give the two rival jobs different eye shapes.
   const cloth=g.createLinearGradient(0,169,0,317);
   cloth.addColorStop(0,blue?'#69143a':'#351a37');
   cloth.addColorStop(1,blue?'#b91b49':'#1c112a');
   g.beginPath();g.moveTo(-2,213);
   g.bezierCurveTo(51,217,120,165,218,156);
   g.lineTo(258,186);g.lineTo(259,272);
   g.quadraticCurveTo(225,258,198,276);
   if(blue){g.lineTo(220,286);g.lineTo(150,301);g.lineTo(161,317)}
   else g.lineTo(166,312);
   g.bezierCurveTo(98,341,59,296,-2,283);
   g.fillStyle=cloth;g.fill();
   arc(24,222,70,226,176,179,6,blue?'#ff7b51':'#e03444');
   arc(151,291,174,278,194,249,6,'#ffc251');
   if(blue)arc(165,300,188,289,199,273,5,'#ffde87')
 }
 let last='';
 return (expression:Expression,blink:number,glance:number,pitch:number)=>{
   const open=1-Math.round(10*blink)/10;
   const look=Math.round(clamp(glance,-1,1)*11*scale)/scale;
   const up=Math.round(clamp(pitch,-1,1)*7*scale)/scale;
   // Closed eyes do not need a repaint when the gaze or blink changes.
   const closed=expedition&&(expression==='joy'||expression==='relaxed'||expression==='ouch'||open<.1);
   const id=closed?expression:expression+' '+open+' '+look+' '+up;
   if(last===id)return;
   last=id;
   const joy=expression==='joy'&&!rival,relax=expression==='relaxed',wow=expression==='wonder',focus=expression==='effort';
   const scared=expression==='scared',sad=expression==='sad',rueful=scared||sad;
   const smirk=expression==='smirk'||rival&&['joy','happy','curious'].includes(expression);
   const ouch=expression==='ouch',straining=expression==='straining',angry=expression==='angry'||straining;
   g.fillStyle=base;g.fillRect(0,0,512,448);
   for(const sign of [-1,1]){
     g.save();g.translate(256,0);g.scale(sign,1);
     const blush=g.createRadialGradient(151,321,7,151,321,60);
     blush.addColorStop(0,'#ff897bad');blush.addColorStop(1,'#ff817100');
     oval(151,321,67,48,blush);
     if(rival)mask();
     else for(const k of [-1,0,1])arc(146+k*12,319,148+k*12,314,151+k*12,310,4,'#e77864ac');
     g.translate(102,262);
     const offset=expression==='curious'&&sign>0?-15:0;
     const brow=rival?'#ffbc4c':blue?'#2d2850':'#743627';
     if(rival&&!rueful&&!ouch&&!wow)arc(-44,angry?-23:-30,-9,-41,52,smirk&&sign<0?-78:-62,10,brow);
     else if(angry||ouch)arc(-37,-34,-10,-42,38,-80,13,brow);
     else if(rueful)arc(-33,-84,-12,-59,32,-55,10,brow);
     else if(smirk)arc(-33,-50,-6,-64,34,sign>0?-81:-60,10,brow);
     else arc(-27,-72+offset+(focus?14:0),-1,-85+offset,28,-71+offset,8,brow);
     if(ouch){
       arc(30,-29,6,-13,-33,3,13,rival?'#ffecba':ink);
       arc(-33,3,7,9,38,23,13,rival?'#ffecba':ink);
     }else if(joy||relax||open<.1){
       arc(-32,9,0,relax?32:-30,34,6,10,rival?'#ffecba':ink);
     }else{
       g.scale(1,open*(wow||scared?1.09:focus?.84:angry?.76:smirk?.82:1));
       if(rival&&!rueful&&!wow){
         g.beginPath();g.moveTo(-48,-24);
         g.quadraticCurveTo(-4,-31,51,-60);
         g.bezierCurveTo(58,62,-30,73,-48,-24);
         g.fillStyle='#fffbda';g.fill()
       }else oval(0,1,46,54,'#fffae9');
       g.save();g.clip();g.translate(look*sign,up);
       if(scared)g.scale(.79,.82);
       oval(0,-2,37.5,53,ink);
       const iris=g.createLinearGradient(0,-28,0,48);
       if(rival){
         for(const [p,c] of [[0,'#651237'],[.47,'#e95915'],[.73,'#ffb617'],[1,'#fff78d']] as const)iris.addColorStop(p,c);
       }else if(blue){
         for(const [p,c] of [[0,'#30214d'],[.47,'#81392c'],[.79,'#d97525'],[1,'#ffe178']] as const)iris.addColorStop(p,c);
       }else for(const [p,c] of [[0,'#182036'],[.47,'#135568'],[.79,'#199696'],[1,'#8be2c0']] as const)iris.addColorStop(p,c);
       oval(0,1,33,45,iris);oval(0,-7,rival?15:22,32,rival?'#290d2d':'#1c2033');
       oval(-sign*12,rival?-12:-20,11.8,13.4,'#ffffff');
       oval(sign*15,14,5.1,5.3,'#fdfff3');
       arc(-14,32,1,40,13,31,3.8,blue||rival?'#ffde8a':'#98ebd0');
       g.restore();
       if(rival&&!rueful&&!wow)arc(-49,-24,8,-33,61,-67,10);
       else{
         arc(-40,-20,-22,-71,25,-46,10);
         arc(24,-46,40,-37,44,-10,10);
         arc(35,-33,45,-28,51,-37,6)
       }
     }
     if(sad){
       oval(17,48,26,10,'#8ad9f8');
       oval(37,60,10,14,'#5bc4ee');
       oval(32,56,4,5,'#fff');
     }
     if(scared&&sign>0){
       oval(74,-8,10,17,'#40b8ee');oval(71,-14,4,6,'#fff');
     }
     g.restore()
   }
   oval(257,312,5.3,3,'#e78b66');
   if(ouch||straining){
     oval(256,351,32,ouch?12:24,'#69283b');
     if(straining)oval(256,363,20,10,'#fa776b');
     arc(236,ouch?350:340,251,ouch?346:335,276,ouch?350:340,10,'#fffbdd');
   }else if(smirk&&rival){
     g.beginPath();g.moveTo(216,342);g.quadraticCurveTo(255,353,301,329);
     g.quadraticCurveTo(265,399,216,342);g.fillStyle='#58182a';g.fill();
     g.beginPath();g.moveTo(269,344);g.lineTo(287,338);g.lineTo(279,357);g.fillStyle='#ffffe8';g.fill();
     arc(217,342,261,356,301,330,6)
   }else if(smirk)arc(229,345,254,369,285,335,8,'#7c3d35');
   else if(rueful){
     arc(228,356,244,338,256,351,7,'#723534');
     arc(256,351,268,338,284,356,7,'#723534');
   }else if(angry)arc(231,355,255,339,281,354,8);
   else if(wow){oval(256,353,10.5,14,'#713834');oval(256,361,6.6,4.6,'#ff968b')}
   else if(joy||expression==='happy'){
     const w=joy?35:27;
     g.beginPath();g.moveTo(256-w,343);g.quadraticCurveTo(256,352,256+w,343);
     g.quadraticCurveTo(256,joy?409:396,256-w,343);g.fillStyle='#672932';g.fill();
     g.save();g.clip();oval(256,372,20,16,'#fc7a74');g.restore()
   }else if(focus)arc(242,352,256,347,270,352,5);
   else arc(236,346,256,364,276,345,6,'#7c3d35');
   texture.needsUpdate=true
 };
}
