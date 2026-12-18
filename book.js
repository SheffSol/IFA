// Local 2D canvas renderer. Coordinates refer to the original photographs.
(() => {
  const stage = $('#document'), screen = $('#volume'), box = $('.showcase');
  const clamp = n=>Math.min(1,Math.max(0,n));
  const mix = (a,b,k)=>a+(b-a)*k;
  const smooth = n=>clamp(n)**2*(3-2*clamp(n));
  const point = (a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
  const pages = [];
  let ratio=0,frame=0, lastPosition=-1;
  const source = name=>new Promise((resolve,reject)=>{
    const img = new Image();
    img.onload=()=>resolve(img);
    img.onerror=reject;
    img.src='assets/'+name+'.jpeg';
  });

  const intro=$('.bookCopy'), key=$('.bookKey'), map=$('.bookMap');
  const svgNS='http://www.w3.org/2000/svg';
  function svgNode(tag,attrs={}){
    const el=document.createElementNS(svgNS,tag);
    for(const [name,value] of Object.entries(attrs))el.setAttribute(name,value);
    return el;
  }
  const pins=Array.from(key.querySelectorAll('li'),(_,i)=>{
    const halo=svgNode('path',{class:'halo'});
    const line=svgNode('path',{class:'leader'});
    const badge=svgNode('g');
    const disk=svgNode('circle');
    const number=svgNode('text');
    number.textContent=i+1;
    badge.append(disk,number);
    map.querySelector('.mapLines').append(halo,line,badge);
    return {halo,line,badge,disk,number};
  });
  // Coordinates are fractions of the rectified two-page spread, measured
  // from its top left. Apply the same spine position and yaw as the canvas.
  function plotPins(W,H,pageWidth,yaw){
    const w=screen.clientWidth,h=screen.clientHeight;
    if(!w || !h)return;
    map.setAttribute('viewBox','0 0 '+w+' '+h);
    const r=Math.min(15,Math.max(9.5,w*.022),Math.max(9.5,h*.042));
    const half=pageWidth*w/W;
    const gap=Math.max(r+5,Math.min(half*.15,w*.5-half-r-2));
    const side=gap/(half*2);
    const up=Math.max(r+5,Math.min(half*.145,h*.49-half*.705-r-2))/(half*1.41);
    const coords=([u,v])=>{
      const x=(u*2-1)*pageWidth, y=(v-.5)*1.41*pageWidth;
      return [(W*.5+x*Math.cos(yaw)-y*Math.sin(yaw))*w/W,
              (H*.49+y*Math.cos(yaw)+x*Math.sin(yaw))*h/H];
    };
    const spacing=Math.max(.108,(2*r+5)/(half*1.41));
    const sixth=.052+spacing;
    const routes=[
      [[-side,.122],[.038,.122]],
      [[-side,.386],[.046,.386]],
      [[-side,.85],[.025,.85]],
      [[.52,-up],[.52,.257],[.568,.257]],
      [[1+side,.052],[.632,.052]],
      [[1+side,sixth],[1.014,sixth],[1.014,.118],[.746,.118]],
      [[1+side,Math.max(.344,sixth+spacing)],[.956,Math.max(.344,sixth+spacing)]],
      [[1+side,.565],[.879,.565]]
    ];
    routes.forEach((route,i)=>{
      const {halo,line,badge,disk,number}=pins[i];
      const points=route.map(coords);
      const d='M'+points.map(pair=>pair.join(',')).join(' L');
      halo.setAttribute('d',d);
      line.setAttribute('d',d);
      badge.setAttribute('transform','translate('+points[0].join(' ')+')');
      disk.setAttribute('r',r);
      number.setAttribute('font-size',Math.round(r*1.04));
    });
  }
  function present(progress){
    const turn=clamp((progress-.04)/.52);
    const opening=mix(smooth(turn),turn,.6);
    const fit=smooth((progress-.60)/.145);
    const out=smooth((progress-.585)/.075);
    const reveal=smooth((progress-.655)/.119);
    // One reveal for the entire legend and its markers, including reverse scroll.
    intro.style.opacity=1-out;
    intro.style.transform='translateY('+(-14*out)+'px)';
    key.style.opacity=map.style.opacity=reveal;
    key.style.transform='translateY('+(22*(1-reveal))+'px)';
    map.style.transform='translateY('+(10*(1-reveal))+'px)';
    const annotated=progress>=.656;
    if(annotated!==intro.inert){
      intro.inert=annotated;key.inert=!annotated;
      intro.setAttribute('aria-hidden',annotated);
      key.setAttribute('aria-hidden',!annotated);
      stage.setAttribute('aria-labelledby',annotated?'keyTitle':'bookTitle');
    }
    screen.setAttribute('aria-pressed',String(opening>=.5));
    draw(screen,opening,false,fit);
  }

  // The two halves of a small texture cell share a diagonal.
  // Map them independently to compensate for the perspective of each photograph.
  function triangle(ctx,img,a,b,c,x,y,w,h) {
    const dx=b[0]-a[0], dy=b[1]-a[1], ex=c[0]-a[0], ey=c[1]-a[1];
    const det=dx*ey-dy*ex;
    const u=w*ey/det, v=-h*dy/det, q=-w*ex/det, r=h*dx/det;
    ctx.save();
    // Expand the edges slightly to avoid seams at subpixel boundaries.
    const path=new Path2D();
    const sx=Math.sign(w),sy=Math.sign(h);
    path.moveTo(x-sx,y-sy);path.lineTo(x+w+3*sx,y-sy);path.lineTo(x-sx,y+h+3*sy);
    path.closePath();
    ctx.clip(path);
    ctx.setTransform(u,v,q,r,x-u*a[0]-q*a[1],y-v*a[0]-r*a[1]);
    ctx.drawImage(img,0,0);
    ctx.restore();
  }
  function texture(img,tl,tr,br,bl){
    const sheet=document.createElement('canvas');
    const W=sheet.width=800,H=sheet.height=1128;
    const ctx=sheet.getContext('2d');
    const mesh=(s,t)=>point(point(tl,tr,s),point(bl,br,s),t);
    const n=8;
    for(let i=0;i<n;i++) for(let j=0;j<n;j++){
      const u=i/n,v=j/n,du=(i+1)/n,dv=(j+1)/n;
      const a=mesh(u,v),b=mesh(du,v),c=mesh(u,dv),d=mesh(du,dv);
      triangle(ctx,img,a,b,c,u*W,v*H,W/n,H/n);
      triangle(ctx,img,d,c,b,du*W,dv*H,-W/n,-H/n);
    }
    return sheet;
  }

  // Cache the soft contact shadow once rather than blurring the full
  // canvas for every frame. The moving shadow on the paper is procedural.
  const shadowMap=document.createElement('canvas');
  shadowMap.width=268;
  shadowMap.height=350;
  const shadowCtx=shadowMap.getContext('2d');
  shadowCtx.shadowColor='rgba(12,27,40,.38)';
  shadowCtx.shadowBlur=17;
  shadowCtx.fillStyle='#04172b';
  shadowCtx.shadowOffsetX=300;
  shadowCtx.fillRect(-266,34,200,282);

  // A folded sheet is a series of connected strips of constant arc length.
  // The hinge moves first. The free edge catches up as the paper settles.
  function draw(canvas,progress,flat=false,fit=0){
    if(!pages.length)return;
    const ctx=canvas.getContext('2d');
    const W=canvas.width,H=canvas.height;
    if(!W || !H)return;
    ctx.clearRect(0,0,W,H);
    const phase=Math.PI*progress, lift=Math.sin(phase);
    const opened=smooth((progress-.15)/.72);
    const yaw=flat?0:mix(-.068,.012,opened)*(1-fit);
    const movingAngle=phase;
    const bend=flat?0:.39*lift;
    const n=flat?1:80;
    const focal=flat?0:.146;
    const right=[],turn=[];
    let x=0,z=0;
    function project(px,pz){
      const scale=1/(1-pz*focal);
      return {x:px*scale,top:-.705*scale,h:1.41*scale,z:pz};
    }
    for(let i=0;i<=n;i++){
      const t=i/n;
      if(i){
        const tilt=movingAngle+bend*(1-2*(i-.5)/n);
        x+=Math.cos(tilt)/n;
        z+=Math.sin(tilt)/n;
      }
      turn.push(project(x,z));
      right.push(project(t,0));
    }
    const arc=turn[n];
    // Match the original A6 framing while keeping the flexible page turn.
    const initial=Math.min(W*mix(.64,.462,opened),H*mix(flat? .635:.579,flat? .603:.556,opened))*(1-.14*lift);
    const width=mix(initial,Math.min(W*.395,H*.53),fit);
    if(fit>0)plotPins(W,H,width,yaw);
    const height=width*1.41;
    const mid=-.5*width*(1-opened);
    ctx.save();
    ctx.translate(W*.5+(flat?offsetX:0),H*.49+(flat?offsetY:0));
    if(flat)ctx.scale(factor,factor);
    ctx.rotate(yaw);
    ctx.translate(mid,0);
    ctx.imageSmoothingEnabled=true;
    for(const points of [right,turn]){
      for(const v of points){v.x*=width;v.top*=width;v.h*=width}
    }
    function outline(points){
      ctx.beginPath();
      ctx.moveTo(0,-height/2);
      for(let k=1;k<=n;k++)ctx.lineTo(points[k].x,points[k].top);
      for(let k=n;k>=0;k--)ctx.lineTo(points[k].x,-points[k].top);
      ctx.closePath();
    }
    function castShadow(x){
      const margin=.17*width;
      ctx.drawImage(shadowMap,Math.min(0,x)-margin,-height/2-margin+width*.036,
        Math.abs(x)+2*margin,height+2*margin);
    }
    function paint(points,moving){
      const edge=points[n];
      ctx.save();
      outline(points);
      if(moving && edge.x<0 && !flat){ctx.globalAlpha=smooth(-edge.x/width);castShadow(edge.x);ctx.globalAlpha=1}
      ctx.fillStyle='#dfd3b9';
      ctx.fill();
      ctx.shadowColor='transparent';
      // The projected normal chooses a face per strip. Both sides can be
      // seen during the turn without a texture swap across the whole sheet.
      if(!moving || flat){
        ctx.drawImage(pages[moving?(progress<.5?0:1):2],Math.min(0,edge.x),-height/2,Math.abs(edge.x),height);
      }else for(let k=0;k<n;k++){
        const p=points[k],q=points[k+1];
        const dx=q.x-p.x;
        if(Math.abs(dx)<.003)continue;
        const back=dx<0;
        const image=pages[moving?(back?1:0):2];
        const stride=image.width/n;
        const sourceX=(back?n-1-k:k)*stride;
        const start=back?q:p,end=back?p:q;
        const v=(end.x-start.x)/stride;
        const bleed=Math.min(stride*.48,.68/v);
        ctx.save();
        ctx.transform(v,(end.top-start.top)/stride,0,(p.h+q.h)*.5/image.height,start.x,start.top);
        ctx.drawImage(image,sourceX-bleed,0,stride+2*bleed,image.height,-bleed,0,stride+2*bleed,image.height);
        ctx.restore();
      }
      ctx.save();
      outline(points);
      ctx.clip();
      if(Math.abs(edge.x)>1){
        const light=ctx.createLinearGradient(0,0,edge.x,0);
        light.addColorStop(0,'rgba(47,27,9,.44)');
        light.addColorStop(.016,'rgba(57,28,0,.24)');
        light.addColorStop(.046,'rgba(82,51,15,.08)');
        light.addColorStop(.136,'rgba(255,252,245,.085)');
        light.addColorStop(.66,'rgba(255,255,255,.01)');
        light.addColorStop(1,'rgba(88,46,16,.08)');
        ctx.fillStyle=light;
        ctx.fillRect(-W,-H,W*2,H*2);
        if(moving && lift>0){
          const shade=ctx.createLinearGradient(0,0,edge.x,0);
          shade.addColorStop(0,'rgba(37,29,20,'+lift*.32+')');
          shade.addColorStop(.55,'rgba(41,29,23,'+lift**2*.19+')');
          shade.addColorStop(1,'rgba(255,243,217,'+lift*.14+')');
          ctx.fillStyle=shade;
          ctx.fillRect(-W,-H,W*2,H*2);
          const highlight=width*(.95-1.89*progress);
          const gloss=ctx.createLinearGradient(highlight-width*.29,0,highlight+width*.29,height*.075);
          gloss.addColorStop(0,'rgba(255,253,235,0)');
          gloss.addColorStop(.52,'rgba(255,253,235,'+lift*.19+')');
          gloss.addColorStop(1,'rgba(255,253,235,0)');
          ctx.fillStyle=gloss;
          ctx.fillRect(-W,-H,W*2,H*2);
        }else if(!moving && !flat){
          const reach=Math.max(.01,arc.x/width+.26*lift+.02);
          const shade=ctx.createLinearGradient(0,0,reach*width,0);
          const opacity=(1-smooth((progress-.33)/.29))*.4;
          shade.addColorStop(0,'rgba(28,21,15,'+opacity+')');
          shade.addColorStop(.58,'rgba(28,20,12,'+opacity*.6+')');
          shade.addColorStop(1,'rgba(28,20,12,0)');
          ctx.fillStyle=shade;
          ctx.fillRect(0,-H,width,H*2);
        }
      }
      ctx.restore();
      if(moving){
        ctx.strokeStyle='rgba(255,240,208,.84)';
        ctx.lineWidth=Math.max(.5,width*.003)*lift+.2;
        ctx.beginPath();ctx.moveTo(edge.x,edge.top);ctx.lineTo(edge.x,-edge.top);ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    castShadow(width);
    for(let layer=6;layer>0;layer--){
      ctx.fillStyle=layer%2?'#eee4d2':'#bcae99';
      ctx.fillRect(0,-height/2+layer*width*.0027,width*(1+layer*.0022),height);
      ctx.shadowColor='transparent';
    }
    ctx.restore();
    paint(right,false);
    paint(turn,true);
    ctx.restore();
  }
  function resize(canvas){
    const scale=Math.min(2,window.devicePixelRatio||1);
    const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);
    if(canvas.width!==w || canvas.height!==h){
      canvas.width=w;
      canvas.height=h;
      return true;
    }
    return false;
  }
  let lastTime=0,velocity=0;
  function render(time){
    frame=0;
    const rect=stage.getBoundingClientRect(), bounds=box.getBoundingClientRect();
    const bar=$('header').offsetHeight;
    const span=rect.height-bounds.height;
    const raw=(bar-rect.top)/Math.max(1,span);
    // Smooth the complete timeline to keep the key in sync during quick swipes.
    const target=reduced.matches?ratio:clamp(raw);
    if(rect.bottom<0 || rect.top>innerHeight+80){lastPosition=-1;return}
    const dt=Math.min(35,Math.max(1,time-lastTime));
    lastTime=time;
    let progress=target;
    if(lastPosition>=0 && !reduced.matches && (Math.abs(target-lastPosition)>.00022 || Math.abs(velocity)>.000004)){
      // Exact critically damped spring step, independent of frame rate.
      const frequency=.023;
      const delta=lastPosition-target;
      const drive=velocity+frequency*delta;
      const decay=Math.exp(-frequency*dt);
      progress=clamp(target+(delta+drive*dt)*decay);
      velocity=(velocity-frequency*drive*dt)*decay;
      update();
    }else velocity=0;
    const changed=resize(screen);
    if(!changed && progress===lastPosition)return;
    const hold=lastPosition>=.775 && progress>=.775;
    ratio=lastPosition=progress;
    if(!hold || changed)present(progress);
  }
  function update(){
    if(!frame)frame=requestAnimationFrame(render);
  }
  function choose(page){
    if(reduced.matches){
      ratio=page;
      update();
      return;
    }
    const rect=stage.getBoundingClientRect();
    const span=rect.height-box.offsetHeight;
    const target=scrollY+rect.top-$('header').offsetHeight+(page? .86:.025)*span;
    window.scrollTo({top:target,behavior:'smooth'});
  }
  screen.onkeydown=e=>{
    if(e.key==='Enter' || e.key===' '){
      e.preventDefault();
      if(!e.repeat)screen.click();
    }
  };
  screen.onclick=()=>choose(ratio<.30?1:0);
  window.addEventListener('scroll',update,{passive:true});
  window.addEventListener('resize',update);
  reduced.addEventListener('change',()=>{ratio=ratio>=.30?1:0;update()});
  const observeSize=new ResizeObserver(update);
  observeSize.observe(box);
  observeSize.observe(screen);
  Promise.all([source('cover'),source('spread')]).then(([cover,spread])=>{
    pages.push(texture(cover,[67,136],[768,116],[827,1168],[46,1185]),
               texture(spread,[110,96],[634,136],[642,852],[91,869]),
               texture(spread,[636,136],[1160,112],[1245,889],[643,852]));
    lastPosition=-1;
    update();
  }).catch(()=>{screen.replaceWith(Object.assign(new Image(),{src:'assets/spread.jpeg',alt:'Книжка A6 / A6 booklet'}))});
})();
