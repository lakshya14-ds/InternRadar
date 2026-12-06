"use client";

import { useEffect, useRef } from "react";

interface Props {
  mode?: "energy-fields" | "technical-nebula";
  className?: string;
  opacity?: number;
}

const VERTEX_SHADER_SOURCE = `
attribute vec2 a_position;
varying vec2 v_texCoord;
void main() {
  v_texCoord = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_ENERGY_FIELDS = `
precision highp float;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
varying vec2 v_texCoord;

vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
float snoise(vec2 v){
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
           -0.571350477418851, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy) );
  vec2 x0 = v -   i + dot(i, C.xx);
  vec2 i1;
  i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
  + i.x + vec3(0.0, i1.x, 1.0 ));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy),
    dot(x12.zw,x12.zw)), 0.0);
  m = m*m ;
  m = m*m ;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

void main() {
    vec2 uv = v_texCoord;
    vec2 mouse = u_mouse / u_resolution;
    
    float n1 = snoise(uv * 2.0 + u_time * 0.1);
    float n2 = snoise(uv * 4.0 - u_time * 0.15 + n1 * 0.5);
    float n3 = snoise(uv * 8.0 + u_time * 0.2 + n2 * 0.3);
    
    vec3 deepSpace = vec3(0.039, 0.059, 0.204);
    vec3 charcoal = vec3(0.06, 0.06, 0.06);
    vec3 electricBlue = vec3(0.0, 0.43, 1.0);
    vec3 violet = vec3(0.4, 0.1, 0.8);
    
    vec3 color = mix(deepSpace, charcoal, uv.y + n1 * 0.1);
    
    float plasma = smoothstep(0.4, 0.5, abs(n2)) * smoothstep(0.6, 0.5, abs(n2));
    color = mix(color, violet, plasma * 0.3);
    
    float dist = distance(uv, mouse);
    float mouseGlow = 0.06 / (dist + 0.4);
    color += electricBlue * mouseGlow * 0.6;
    
    float waves = sin(uv.y * 10.0 + n3 * 2.0 + u_time * 0.5) * 0.5 + 0.5;
    color += electricBlue * waves * 0.03;
    
    float vignette = smoothstep(1.5, 0.5, length(uv - 0.5) * 2.0);
    color *= vignette;
    
    float grain = fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453);
    color += (grain - 0.5) * 0.015;
    
    gl_FragColor = vec4(color, 1.0);
}
`;

const FRAGMENT_SHADER_TECHNICAL_NEBULA = `
precision highp float;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
varying vec2 v_texCoord;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p *= 2.0;
        a *= 0.5;
    }
    return v;
}

void main() {
    vec2 uv = v_texCoord;
    vec2 mouse = u_mouse / u_resolution;
    
    float n = fbm(uv * 3.0 + u_time * 0.05);
    float n2 = fbm(uv * 6.0 - u_time * 0.08 + n);
    
    vec3 deepBackground = vec3(0.02, 0.03, 0.1);
    vec3 electricBlue = vec3(0.0, 0.43, 1.0);
    vec3 violet = vec3(0.3, 0.1, 0.6);
    
    vec3 color = mix(deepBackground, vec3(0.01), uv.y);
    
    float lines = smoothstep(0.45, 0.5, abs(sin(n2 * 10.0 + u_time * 0.2)));
    color = mix(color, electricBlue, lines * 0.05);
    
    float d = distance(uv, mouse);
    float spotlight = 0.08 / (d + 0.6);
    color += electricBlue * spotlight * 0.4;
    
    color += violet * (n * 0.1);
    
    float vignette = smoothstep(1.2, 0.4, length(uv - 0.5));
    color *= vignette;
    
    float grain = hash(uv + fract(u_time)) * 0.02;
    color += grain;

    gl_FragColor = vec4(color, 1.0);
}
`;

export function ShaderBackground({ mode = "energy-fields", className = "", opacity = 0.6 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let animationFrameId: number;
    let gl: WebGLRenderingContext | null = null;

    try {
      gl = canvas.getContext("webgl") || (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
    } catch (e) {
      console.error("WebGL context creation failed", e);
    }

    if (!gl) return;

    // Helper to compile shader
    const compileShader = (type: number, source: string): WebGLShader | null => {
      const shader = gl!.createShader(type);
      if (!shader) return null;
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) {
        console.error("Shader compile error:", gl!.getShaderInfoLog(shader));
        gl!.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fragmentSource = mode === "energy-fields" ? FRAGMENT_SHADER_ENERGY_FIELDS : FRAGMENT_SHADER_TECHNICAL_NEBULA;
    const fs = compileShader(gl.FRAGMENT_SHADER, fragmentSource);

    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Program link error:", gl.getProgramInfoLog(program));
      return;
    }

    gl.useProgram(program);

    // Setup buffer
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([
        -1, -1,
         1, -1,
        -1,  1,
        -1,  1,
         1, -1,
         1,  1,
      ]),
      gl.STATIC_DRAW
    );

    const positionLocation = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(program, "u_time");
    const uResolution = gl.getUniformLocation(program, "u_resolution");
    const uMouse = gl.getUniformLocation(program, "u_mouse");

    let mouse = { x: canvas.width / 2, y: canvas.height / 2 };

    const handleMouseMove = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width && rect.height) {
        const nx = (event.clientX - rect.left) / rect.width;
        const ny = 1.0 - (event.clientY - rect.top) / rect.height;
        mouse.x = nx * canvas.width;
        mouse.y = ny * canvas.height;
      }
    };

    window.addEventListener("mousemove", handleMouseMove);

    const handleResize = () => {
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(canvas);
    handleResize();

    const render = (time: number) => {
      if (!gl || !canvas) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (uTime) gl.uniform1f(uTime, time * 0.001);
      if (uResolution) gl.uniform2f(uResolution, canvas.width, canvas.height);
      if (uMouse) gl.uniform2f(uMouse, mouse.x, mouse.y);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(render);
    };

    render(0);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("mousemove", handleMouseMove);
      resizeObserver.disconnect();
      if (gl) {
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        gl.deleteBuffer(buffer);
      }
    };
  }, [mode]);

  return (
    <canvas
      ref={canvasRef}
      style={{ opacity }}
      className={`absolute inset-0 w-full h-full pointer-events-none block ${className}`}
    />
  );
}
