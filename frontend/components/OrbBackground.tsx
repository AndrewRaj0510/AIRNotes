"use client";

import { Mesh, Program, Renderer, Triangle, Vec3 } from "ogl";
import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

/**
 * OrbBackground
 * Full-bleed animated WebGL orb used as the hero section background.
 * Self-contained: no external CSS file needed.
 */
export default function OrbBackground() {
  const { resolvedTheme } = useTheme();
  // Use dark bg by default; the shader will blend the orb to match
  const bgColor = resolvedTheme === "light" ? "#fafafc" : "#08080f";

  const containerRef = useRef<HTMLDivElement>(null);
  const bgColorRef = useRef(bgColor);

  // Keep the ref up-to-date so the animation loop picks up theme changes
  useEffect(() => {
    bgColorRef.current = bgColor;
  }, [bgColor]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    /* ── shaders ── */
    const vert = /* glsl */ `
      precision highp float;
      attribute vec2 position;
      attribute vec2 uv;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `;

    const frag = /* glsl */ `
      precision highp float;

      uniform float iTime;
      uniform vec3  iResolution;
      uniform float hue;
      uniform float hover;
      uniform float rot;
      uniform float hoverIntensity;
      uniform vec3  backgroundColor;
      varying vec2 vUv;

      vec3 rgb2yiq(vec3 c){
        return vec3(dot(c,vec3(0.299,0.587,0.114)),dot(c,vec3(0.596,-0.274,-0.322)),dot(c,vec3(0.211,-0.523,0.312)));
      }
      vec3 yiq2rgb(vec3 c){
        return vec3(c.x+0.956*c.y+0.621*c.z,c.x-0.272*c.y-0.647*c.z,c.x-1.106*c.y+1.703*c.z);
      }
      vec3 adjustHue(vec3 color,float deg){
        float rad=deg*3.14159265/180.0;
        vec3 yiq=rgb2yiq(color);
        float c2=cos(rad),s2=sin(rad);
        yiq=vec3(yiq.x,yiq.y*c2-yiq.z*s2,yiq.y*s2+yiq.z*c2);
        return yiq2rgb(yiq);
      }
      vec3 hash33(vec3 p){
        p=fract(p*vec3(0.1031,0.11369,0.13787));
        p+=dot(p,p.yxz+19.19);
        return -1.0+2.0*fract(vec3(p.x+p.y,p.x+p.z,p.y+p.z)*p.zyx);
      }
      float snoise3(vec3 p){
        const float K1=0.333333333,K2=0.166666667;
        vec3 i=floor(p+(p.x+p.y+p.z)*K1);
        vec3 d0=p-(i-(i.x+i.y+i.z)*K2);
        vec3 e=step(vec3(0.0),d0-d0.yzx);
        vec3 i1=e*(1.0-e.zxy),i2=1.0-e.zxy*(1.0-e);
        vec3 d1=d0-(i1-K2),d2=d0-(i2-K1),d3=d0-0.5;
        vec4 h=max(0.6-vec4(dot(d0,d0),dot(d1,d1),dot(d2,d2),dot(d3,d3)),0.0);
        vec4 n=h*h*h*h*vec4(dot(d0,hash33(i)),dot(d1,hash33(i+i1)),dot(d2,hash33(i+i2)),dot(d3,hash33(i+1.0)));
        return dot(vec4(31.316),n);
      }
      vec4 extractAlpha(vec3 col){float a=max(max(col.r,col.g),col.b);return vec4(col/(a+1e-5),a);}

      const vec3 c1=vec3(0.611765,0.262745,0.996078);
      const vec3 c2=vec3(0.298039,0.760784,0.913725);
      const vec3 c3=vec3(0.062745,0.078431,0.600000);
      const float IR=0.6,NS=0.65;

      float l1(float i,float a,float d){return i/(1.0+d*a);}
      float l2(float i,float a,float d){return i/(1.0+d*d*a);}

      vec4 draw(vec2 uv){
        vec3 col1=adjustHue(c1,hue),col2=adjustHue(c2,hue),col3=adjustHue(c3,hue);
        float ang=atan(uv.y,uv.x),len=length(uv);
        float invLen=len>0.0?1.0/len:0.0;
        float bgLum=dot(backgroundColor,vec3(0.299,0.587,0.114));
        float n0=snoise3(vec3(uv*NS,iTime*0.5))*0.5+0.5;
        float r0=mix(mix(IR,1.0,0.4),mix(IR,1.0,0.6),n0);
        float d0=distance(uv,(r0*invLen)*uv);
        float v0=l1(1.0,10.0,d0);
        v0*=smoothstep(r0*1.05,r0,len);
        float iF=smoothstep(r0*0.8,r0*0.95,len);
        v0*=mix(iF,1.0,bgLum*0.7);
        float cl=cos(ang+iTime*2.0)*0.5+0.5;
        float a=iTime*-1.0;
        vec2 pos=vec2(cos(a),sin(a))*r0;
        float dd=distance(uv,pos);
        float v1=l2(1.5,5.0,dd);v1*=l1(1.0,50.0,d0);
        float v2=smoothstep(1.0,mix(IR,1.0,n0*0.5),len);
        float v3=smoothstep(IR,mix(IR,1.0,0.5),len);
        vec3 base=mix(col1,col2,cl);
        float fade=mix(1.0,0.1,bgLum);
        vec3 dark=mix(col3,base,v0);dark=(dark+v1)*v2*v3;dark=clamp(dark,0.0,1.0);
        vec3 light=(base+v1)*mix(1.0,v2*v3,fade);light=mix(backgroundColor,light,v0);light=clamp(light,0.0,1.0);
        return extractAlpha(mix(dark,light,bgLum));
      }

      void main(){
        vec2 center=iResolution.xy*0.5;
        float size=min(iResolution.x,iResolution.y);
        vec2 uv=(vUv*iResolution.xy-center)/size*2.0;
        float s=sin(rot),cc=cos(rot);
        uv=vec2(cc*uv.x-s*uv.y,s*uv.x+cc*uv.y);
        // cos instead of sin: cos(0)=1 so distortion is maximum at centre, not zero
        uv.x+=hover*hoverIntensity*0.12*cos(uv.y*8.0+iTime);
        uv.y+=hover*hoverIntensity*0.12*cos(uv.x*8.0+iTime);
        vec4 col=draw(uv);
        gl_FragColor=vec4(col.rgb*col.a,col.a);
      }
    `;

    /* ── OGL setup ── */
    const renderer = new Renderer({ alpha: true, premultipliedAlpha: false });
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    container.appendChild(gl.canvas);

    // Ensure canvas fills container
    gl.canvas.style.position = "absolute";
    gl.canvas.style.inset = "0";
    gl.canvas.style.width = "100%";
    gl.canvas.style.height = "100%";

    const geometry = new Triangle(gl);

    function hexToVec3(hex: string): Vec3 {
      const r = parseInt(hex.slice(1, 3), 16) / 255;
      const g = parseInt(hex.slice(3, 5), 16) / 255;
      const b = parseInt(hex.slice(5, 7), 16) / 255;
      return new Vec3(r, g, b);
    }

    const program = new Program(gl, {
      vertex: vert,
      fragment: frag,
      uniforms: {
        iTime: { value: 0 },
        iResolution: { value: new Vec3(container.clientWidth, container.clientHeight, 1) },
        hue: { value: 0 },
        hover: { value: 0 },
        rot: { value: 0 },
        hoverIntensity: { value: 0.5 },
        backgroundColor: { value: hexToVec3(bgColorRef.current) },
      },
    });

    const mesh = new Mesh(gl, { geometry, program });

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      const w = container!.clientWidth;
      const h = container!.clientHeight;
      renderer.setSize(w * dpr, h * dpr);
      gl.canvas.style.width = w + "px";
      gl.canvas.style.height = h + "px";
      program.uniforms.iResolution.value.set(w * dpr, h * dpr, (w * dpr) / (h * dpr));
    }
    window.addEventListener("resize", resize);
    resize();

    let raf: number;
    let targetHover = 0;
    let currentRot = 0;
    let lastTime = 0;

    // Activate hover only within the orb circle radius + 10% margin
    const onMove = (e: MouseEvent) => {
      const r = container!.getBoundingClientRect();
      const centerX = r.left + r.width / 2;
      const centerY = r.top + r.height / 2;
      const dx = e.clientX - centerX;
      const dy = e.clientY - centerY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      // orb fills the smaller dimension of the container
      const orbRadius = Math.min(r.width, r.height) / 2;
      targetHover = dist < orbRadius * 1.1 ? 1 : 0;
    };
    const onLeave = () => { targetHover = 0; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseleave", onLeave);

    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min((t - lastTime) * 0.001, 0.05);
      lastTime = t;
      program.uniforms.iTime.value = t * 0.001;
      program.uniforms.backgroundColor.value = hexToVec3(bgColorRef.current);
      program.uniforms.hover.value += (targetHover - program.uniforms.hover.value) * 0.1;
      if (program.uniforms.hover.value > 0.5) currentRot += dt * 0.3;
      program.uniforms.rot.value = currentRot;
      renderer.render({ scene: mesh });
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
      if (container.contains(gl.canvas)) container.removeChild(gl.canvas);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);   // ← runs once; theme changes are read via bgColorRef

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{
        position: "absolute",
        // Shift orb down 5% from previous position
        top: "-5%",
        left: 0,
        right: 0,
        bottom: "5%",
        zIndex: 0,
        overflow: "hidden",
      }}
    />
  );
}
