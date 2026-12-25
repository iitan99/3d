import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const canvas=document.querySelector('#world');
const fallback=document.querySelector('#fallback');
const statusEl=document.querySelector('#status');
let renderer,scene,camera,clock;
try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.15;
}catch(e){fallback.style.display='block';statusEl.textContent='WebGL unavailable';throw e}
scene=new THREE.Scene();
scene.background=new THREE.Color(0x101b2b);
scene.fog=new THREE.FogExp2(0x101b2b,.027);
camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.1,160);
camera.position.set(0,8.5,17);
clock=new THREE.Clock();

scene.add(new THREE.HemisphereLight(0xa9d6ff,0x342b28,2.1));
const key=new THREE.DirectionalLight(0xffe3c4,3.0);key.position.set(-7,13,8);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-16;key.shadow.camera.right=16;key.shadow.camera.top=16;key.shadow.camera.bottom=-16;scene.add(key);
const rim=new THREE.DirectionalLight(0x4c9cff,2.5);rim.position.set(8,7,-9);scene.add(rim);

const mat=(color,roughness=.72,metalness=.05)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const stone=mat(0x394553),darkStone=mat(0x202c3a),sand=mat(0x62616a),blue=mat(0x246b9b,.48,.2),red=mat(0x9b3e4b,.5,.16),cloth=mat(0x18212c),skin=mat(0xc99575),wood=mat(0x493a30),glowBlue=new THREE.MeshBasicMaterial({color:0x55caff}),glowRed=new THREE.MeshBasicMaterial({color:0xff6676});

const floor=new THREE.Mesh(new THREE.CylinderGeometry(12,13,.7,64),sand);floor.position.y=-.4;floor.receiveShadow=true;scene.add(floor);
const ring=new THREE.Mesh(new THREE.TorusGeometry(9.4,.08,8,100),mat(0xb0a18a,.6,.25));ring.rotation.x=Math.PI/2;ring.position.y=-.02;scene.add(ring);
for(let i=0;i<24;i++){const a=i/24*Math.PI*2;const p=new THREE.Mesh(new THREE.BoxGeometry(.13,.04,.65),mat(0xbbb0a0));p.position.set(Math.cos(a)*9.4,.02,Math.sin(a)*9.4);p.rotation.y=-a;scene.add(p)}
const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),mat(0x111c27));ground.rotation.x=-Math.PI/2;ground.position.y=-.78;ground.receiveShadow=true;scene.add(ground);
for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const x=Math.cos(a)*13,z=Math.sin(a)*13;const base=new THREE.Mesh(new THREE.CylinderGeometry(.8,1.1,5,8),darkStone);base.position.set(x,1.9,z);base.castShadow=true;base.receiveShadow=true;scene.add(base);const cap=new THREE.Mesh(new THREE.CylinderGeometry(1.15,.9,.35,8),stone);cap.position.set(x,4.55,z);cap.castShadow=true;scene.add(cap)}
for(let i=0;i<38;i++){const a=Math.random()*Math.PI*2,r=17+Math.random()*20,x=Math.cos(a)*r,z=Math.sin(a)*r;const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.32,2.4,6),wood);trunk.position.set(x,.5,z);trunk.castShadow=true;scene.add(trunk);const crown=new THREE.Mesh(new THREE.ConeGeometry(1.35,3.8,7),mat(i%2?0x1e493f:0x284c47));crown.position.set(x,3.1,z);crown.castShadow=true;scene.add(crown)}

function makeFighter(primary,accent,x,z){
 const root=new THREE.Group();root.position.set(x,0,z);scene.add(root);
 const body=new THREE.Group();root.add(body);
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.48,.9,5,10),primary);torso.position.y=1.65;torso.castShadow=true;body.add(torso);
 const chest=new THREE.Mesh(new THREE.BoxGeometry(.92,.35,.56),accent);chest.position.set(0,1.86,0);chest.castShadow=true;body.add(chest);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.39,20,16),skin);head.position.y=2.55;head.scale.set(.88,1.05,.9);head.castShadow=true;body.add(head);
 const hair=new THREE.Mesh(new THREE.SphereGeometry(.43,12,10),primary);hair.position.set(0,2.83,-.03);hair.scale.set(1.05,.7,1.05);hair.castShadow=true;body.add(hair);
 for(let i=0;i<5;i++){const spike=new THREE.Mesh(new THREE.ConeGeometry(.13,.55,5),primary);spike.position.set((i-2)*.16,3.12,-.08);spike.rotation.z=(i-2)*-.28;body.add(spike)}
 const headband=new THREE.Mesh(new THREE.BoxGeometry(.72,.12,.12),accent);headband.position.set(0,2.78,.32);body.add(headband);
 const belt=new THREE.Mesh(new THREE.TorusGeometry(.42,.09,6,18),accent);belt.position.y=1.18;belt.rotation.x=Math.PI/2;body.add(belt);
 const limbs=[];
 for(const side of [-1,1]){
  const arm=new THREE.Group();arm.position.set(side*.57,2.05,0);body.add(arm);
  const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.16,.53,4,8),primary);upper.position.y=-.27;upper.rotation.z=side*-.18;upper.castShadow=true;arm.add(upper);
  const fore=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.48,4,8),skin);fore.position.set(side*.04,-.72,.04);fore.castShadow=true;arm.add(fore);
  const fist=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),skin);fist.position.set(side*.04,-1.02,.06);arm.add(fist);limbs.push(arm);
  const leg=new THREE.Group();leg.position.set(side*.25,1.05,0);body.add(leg);
  const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(.2,.62,4,8),cloth);thigh.position.y=-.38;thigh.castShadow=true;leg.add(thigh);
  const boot=new THREE.Mesh(new THREE.BoxGeometry(.34,.25,.55),accent);boot.position.set(0,-.78,.1);boot.castShadow=true;leg.add(boot);limbs.push(leg);
 }
 const aura=new THREE.Mesh(new THREE.SphereGeometry(1.15,16,12),new THREE.MeshBasicMaterial({color:primary===blue?0x45bfff:0xff596b,transparent:true,opacity:0,wireframe:true}));aura.position.y=1.5;root.add(aura);
 return {root,body,limbs,aura,health:100,chakra:100,guard:false,stun:0,attack:0,side:primary===blue?1:2,hitFlash:0};
}
const p1=makeFighter(blue,glowBlue,-3.3,1.2),p2=makeFighter(red,glowRed,3.3,-1.2);
p1.root.rotation.y=Math.PI/2;p2.root.rotation.y=-Math.PI/2;
const dust=[];
const dustGeo=new THREE.SphereGeometry(.035,5,5);
for(let i=0;i<70;i++){const m=new THREE.Mesh(dustGeo,new THREE.MeshBasicMaterial({color:i%3?0x9ebbd0:0xffc28d,transparent:true,opacity:.28+Math.random()*.4}));m.position.set((Math.random()-.5)*24,Math.random()*6-1,(Math.random()-.5)*24);scene.add(m);dust.push({mesh:m,speed:.2+Math.random()*.5,phase:Math.random()*6})}
const sparks=[];
function burstAt(pos,color){for(let i=0;i<16;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.055,5,5),new THREE.MeshBasicMaterial({color,transparent:true}));m.position.copy(pos);scene.add(m);const v=new THREE.Vector3((Math.random()-.5)*5,Math.random()*4,(Math.random()-.5)*5);sparks.push({mesh:m,v,life:.55})}}
const keys={};addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase()))e.preventDefault()});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
let moveX=0,moveY=0,matchTime=99,ended=false,roundStarted=false,touchGuard=false;
const stick=document.querySelector('#stick'),stickWrap=document.querySelector('.stick-wrap');let stickPointer=null;
stickWrap.addEventListener('pointerdown',e=>{stickPointer=e.pointerId;stickWrap.setPointerCapture(e.pointerId);updateStick(e)});
stickWrap.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)updateStick(e)});
function updateStick(e){const r=stickWrap.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const max=35,len=Math.hypot(dx,dy)||1;if(len>max){dx=dx/len*max;dy=dy/len*max}moveX=dx/max;moveY=dy/max;stick.style.transform=`translate(${dx}px,${dy}px)`}
function releaseStick(e){if(e.pointerId===stickPointer){stickPointer=null;moveX=moveY=0;stick.style.transform='translate(0,0)'}}
stickWrap.addEventListener('pointerup',releaseStick);stickWrap.addEventListener('pointercancel',releaseStick);
function setAction(name,down){if(name==='guard')touchGuard=down;if(name==='strike'&&down)strike(p1,p2);if(name==='burst'&&down)chakraBurst(p1,p2)}
document.querySelectorAll('[data-action]').forEach(b=>{const n=b.dataset.action;b.addEventListener('pointerdown',e=>{e.preventDefault();setAction(n,true)});['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,()=>{if(n==='guard')setAction(n,false)}))});
function strike(a,b){if(ended||a.attack>0||a.stun>0)return;a.attack=.38;if(a.chakra<0)return;const d=a.root.position.distanceTo(b.root.position);if(d<3.25){const blocked=b.guard;const damage=blocked?4:11;b.health=Math.max(0,b.health-damage);if(!blocked){b.stun=.22;burstAt(b.root.position.clone().add(new THREE.Vector3(0,1.5,0)),0x9bdcff)}else burstAt(b.root.position.clone().add(new THREE.Vector3(0,1.5,0)),0xa8c7e8)}}
function chakraBurst(a,b){if(ended||a.chakra<28||a.attack>0)return;a.chakra-=28;a.attack=.62;a.aura.material.opacity=.5;burstAt(a.root.position.clone().add(new THREE.Vector3(0,1.5,0)),a.side===1?0x5dcaff:0xff6575);if(a.root.position.distanceTo(b.root.position)<5){b.health=Math.max(0,b.health-(b.guard?7:18));if(!b.guard)b.stun=.48}}
function hud(){for(const [id,p] of [['p1',p1],['p2',p2]]){document.querySelector('#'+id+'-health').style.width=p.health+'%';document.querySelector('#'+id+'-chakra').style.width=p.chakra+'%';document.querySelector('#'+id+'-health-label').textContent=Math.ceil(p.health);document.querySelector('#'+id+'-chakra-label').textContent=Math.ceil(p.chakra)}document.querySelector('#timer').textContent=Math.ceil(matchTime)}
document.querySelector('#reset').addEventListener('click',reset);
function reset(){p1.health=p2.health=100;p1.chakra=p2.chakra=100;p1.stun=p2.stun=p1.attack=p2.attack=0;p1.root.position.set(-3.3,0,1.2);p2.root.position.set(3.3,0,-1.2);matchTime=99;ended=false;roundStarted=true;document.querySelector('#callout').style.opacity=0;hud()}
document.querySelector('#replay').addEventListener('click',reset);
function updateFighter(p,dt,other,isPlayer){if(p.stun>0)p.stun-=dt;if(p.attack>0)p.attack-=dt;if(p.hitFlash>0)p.hitFlash-=dt;p.aura.material.opacity=Math.max(0,p.aura.material.opacity-dt*1.8);p.chakra=Math.min(100,p.chakra+dt*2.4);
 let dx=0,dz=0;if(isPlayer){dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+moveX;dz=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+moveY;if(keys.j){keys.j=false;strike(p,other)}if(keys.l){keys.l=false;chakraBurst(p,other)}p.guard=!!keys.k||touchGuard}
 else {const diff=new THREE.Vector3().subVectors(p.root.position,other.root.position);const d=diff.length();if(d>2.5){dx=-Math.sign(diff.x)*.35;dz=-Math.sign(diff.z)*.35}if(d<2.9&&Math.random()<dt*.7)strike(p,other);if(d<4.3&&p.chakra>40&&Math.random()<dt*.12)chakraBurst(p,other)}
 if(p.stun<=0){const len=Math.hypot(dx,dz);if(len>0){p.root.position.x+=dx/Math.max(1,len)*dt*4.1;p.root.position.z+=dz/Math.max(1,len)*dt*4.1;p.body.position.y=Math.abs(Math.sin(performance.now()*.012))*0.035;}}
 p.root.position.x=THREE.MathUtils.clamp(p.root.position.x,-7.5,7.5);p.root.position.z=THREE.MathUtils.clamp(p.root.position.z,-6.5,6.5);
 const dir=new THREE.Vector3().subVectors(other.root.position,p.root.position);p.root.rotation.y=Math.atan2(dir.x,dir.z);
 const moving=Math.abs(dx)+Math.abs(dz)>.1;const t=performance.now()*.009; p.limbs.forEach((limb,i)=>{const swing=moving?Math.sin(t+(i%2)*Math.PI)*.48:0;limb.rotation.x=swing+(p.attack>0&&i<2?-.65:0)});p.body.rotation.z=p.stun>0?Math.sin(t*5)*.08:0;
}
function finish(){ended=true;const winner=p1.health===p2.health?'DRAW':p1.health>p2.health?'PLAYER 1 WINS':'RIVAL WINS';const c=document.querySelector('#callout');c.querySelector('span').textContent='MATCH COMPLETE';c.querySelector('b').textContent=winner;c.querySelector('small').textContent='Press RESET MATCH to fight again';c.style.opacity=1}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);if(!ended){updateFighter(p1,dt,p2,true);updateFighter(p2,dt,p1,false);if(roundStarted){matchTime=Math.max(0,matchTime-dt);if(matchTime<=0||p1.health<=0||p2.health<=0)finish()}}dust.forEach((d,i)=>{d.mesh.position.y+=Math.sin(performance.now()*.0005+d.phase)*dt*.12;d.mesh.position.x+=Math.sin(performance.now()*.0003+d.phase)*dt*d.speed*.1});for(let i=sparks.length-1;i>=0;i--){const s=sparks[i];s.life-=dt;s.mesh.position.addScaledVector(s.v,dt);s.v.y-=5*dt;s.mesh.material.opacity=Math.max(0,s.life*2);if(s.life<=0){scene.remove(s.mesh);sparks.splice(i,1)}}const mid=p1.root.position.clone().add(p2.root.position).multiplyScalar(.5);camera.position.x=THREE.MathUtils.lerp(camera.position.x,mid.x*.32,dt*1.8);camera.position.z=THREE.MathUtils.lerp(camera.position.z,17+Math.abs(p1.root.position.x-p2.root.position.x)*.22,dt*1.5);camera.lookAt(mid.x,1.25,mid.z);renderer.render(scene,camera);hud()}
reset();document.querySelector('#callout').style.opacity=0;statusEl.textContent='Prototype ready · Rival uses basic training AI';animate();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.setSize(innerWidth,innerHeight)});
