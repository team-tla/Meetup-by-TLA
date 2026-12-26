import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ShieldCheck } from 'lucide-react';

interface Shield3DProps {
  size?: number;
  accentHex?: string;
  className?: string;
}

/**
 * Real Three.js WebGL interactive 3D faceted security shield with orbital particles.
 * Gracefully degrades to a crisp vector shield if WebGL context is unavailable.
 */
export const Shield3D: React.FC<Shield3DProps> = ({
  size = 240,
  accentHex = '#6366f1',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | undefined;
    let rafId = 0;

    try {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      camera.position.z = 4.6;

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(size, size);
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Shield outline shape
      const shape = new THREE.Shape();
      shape.moveTo(0, 1.38);
      shape.quadraticCurveTo(0.75, 1.15, 1.08, 0.96);
      shape.lineTo(0.98, -0.15);
      shape.quadraticCurveTo(0.72, -1.05, 0, -1.42);
      shape.quadraticCurveTo(-0.72, -1.05, -0.98, -0.15);
      shape.lineTo(-1.08, 0.96);
      shape.quadraticCurveTo(-0.75, 1.15, 0, 1.38);

      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.28,
        bevelEnabled: true,
        bevelSegments: 4,
        steps: 1,
        bevelSize: 0.1,
        bevelThickness: 0.1,
      });
      geometry.center();

      const primaryColor = new THREE.Color(accentHex);

      const glassMaterial = new THREE.MeshPhysicalMaterial({
        color: primaryColor,
        metalness: 0.22,
        roughness: 0.18,
        transmission: 0.45,
        transparent: true,
        opacity: 0.88,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
      });

      const shieldMesh = new THREE.Mesh(geometry, glassMaterial);

      // Crisp wireframe bevel accent
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        wireframe: true,
        transparent: true,
        opacity: 0.18,
      });
      const wireMesh = new THREE.Mesh(geometry, wireMat);
      wireMesh.scale.setScalar(1.01);

      // Inner lock torus emblem
      const lockGroup = new THREE.Group();
      const bodyGeo = new THREE.BoxGeometry(0.48, 0.36, 0.14);
      const metalMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        metalness: 0.85,
        roughness: 0.15,
      });
      const lockBody = new THREE.Mesh(bodyGeo, metalMat);
      lockBody.position.set(0, -0.06, 0.28);

      const shackleGeo = new THREE.TorusGeometry(0.14, 0.04, 16, 32, Math.PI);
      const shackle = new THREE.Mesh(shackleGeo, metalMat);
      shackle.position.set(0, 0.12, 0.28);
      lockGroup.add(lockBody, shackle);

      const heroGroup = new THREE.Group();
      heroGroup.add(shieldMesh, wireMesh, lockGroup);
      scene.add(heroGroup);

      // Subtle orbital particles
      const particleCount = 68;
      const positions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i++) {
        const radius = 1.6 + Math.random() * 0.7;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = radius * Math.cos(phi);
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0xc4b5fd,
        size: 0.042,
        transparent: true,
        opacity: 0.72,
      });
      const particles = new THREE.Points(pGeo, pMat);
      scene.add(particles);

      // Studio lighting
      const ambient = new THREE.AmbientLight(0xffffff, 0.75);
      const key = new THREE.DirectionalLight(0xffffff, 1.9);
      key.position.set(3, 4, 5);
      const rim = new THREE.PointLight(primaryColor, 3.2, 12);
      rim.position.set(-3, -1, 3);
      scene.add(ambient, key, rim);

      let targetRotX = 0;
      let targetRotY = 0;
      const onPointer = (e: MouseEvent) => {
        const rect = container.getBoundingClientRect();
        const nx = (e.clientX - (rect.left + rect.width / 2)) / (window.innerWidth / 2);
        const ny = (e.clientY - (rect.top + rect.height / 2)) / (window.innerHeight / 2);
        targetRotY = Math.max(-0.45, Math.min(0.45, nx * 0.55));
        targetRotX = Math.max(-0.35, Math.min(0.35, ny * 0.45));
      };
      window.addEventListener('mousemove', onPointer);

      const clock = new THREE.Clock();
      const renderLoop = () => {
        const t = clock.getElapsedTime();
        heroGroup.rotation.y += (targetRotY + Math.sin(t * 0.7) * 0.24 - heroGroup.rotation.y) * 0.06;
        heroGroup.rotation.x += (targetRotX + Math.cos(t * 0.5) * 0.08 - heroGroup.rotation.x) * 0.06;
        heroGroup.position.y = Math.sin(t * 1.1) * 0.08;
        particles.rotation.y = t * 0.14;
        particles.rotation.x = t * 0.06;
        renderer?.render(scene, camera);
        rafId = requestAnimationFrame(renderLoop);
      };
      renderLoop();

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('mousemove', onPointer);
        geometry.dispose();
        glassMaterial.dispose();
        wireMat.dispose();
        bodyGeo.dispose();
        shackleGeo.dispose();
        metalMat.dispose();
        pGeo.dispose();
        pMat.dispose();
        renderer?.dispose();
      };
    } catch {
      setWebglFailed(true);
      renderer?.dispose();
      return undefined;
    }
  }, [size, accentHex]);

  if (webglFailed) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/30 shadow-2xl shadow-[var(--accent-glow)] ${className}`}
      >
        <ShieldCheck className="w-1/2 h-1/2 text-[var(--accent)]" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{ width: size, height: size }}
      aria-label="3D End-to-End Encryption Shield"
      className={`select-none ${className}`}
    />
  );
};
