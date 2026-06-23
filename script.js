(function() {
  if (typeof THREE !== 'undefined') {
    try {
      var isMobile = window.innerWidth < 768;
      var scene = new THREE.Scene();
      var camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
      var renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      var canvas = document.getElementById('three-canvas');
      if (canvas) canvas.appendChild(renderer.domElement);

      // --- 3D Shapes ---
      var shapes = [];
      var colors = [0x00ffff, 0xff00ff, 0xffff00, 0x0088ff, 0xff0088];
      var geometries = [
        new THREE.TorusGeometry(0.8, 0.25, 16, 32),
        new THREE.IcosahedronGeometry(0.7, 0),
        new THREE.OctahedronGeometry(0.7),
        new THREE.TorusKnotGeometry(0.6, 0.2, 64, 8),
        new THREE.DodecahedronGeometry(0.6)
      ];
      var shapeCount = isMobile ? 6 : 12;
      for (var i = 0; i < shapeCount; i++) {
        var geo = geometries[i % geometries.length];
        var color = colors[i % colors.length];
        var mat = new THREE.MeshBasicMaterial({ color: color, wireframe: true, transparent: true, opacity: 0.12 + Math.random() * 0.12 });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.position.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, -5 - Math.random() * 10);
        mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        mesh.userData = { rotX: (Math.random() - 0.5) * 0.02, rotY: (Math.random() - 0.5) * 0.02, floatAmp: 0.3 + Math.random() * 0.5, floatSpeed: 0.3 + Math.random() * 0.5, floatOffset: Math.random() * Math.PI * 2, baseY: mesh.position.y };
        scene.add(mesh);
        shapes.push(mesh);
      }

      // --- Particles ---
      var particleCount = isMobile ? 300 : 800;
      var particleGeo = new THREE.BufferGeometry();
      var positions = new Float32Array(particleCount * 3);
      var particleColors = new Float32Array(particleCount * 3);
      for (var j = 0; j < particleCount; j++) {
        positions[j * 3] = (Math.random() - 0.5) * 30;
        positions[j * 3 + 1] = (Math.random() - 0.5) * 30;
        positions[j * 3 + 2] = -5 - Math.random() * 20;
        var c = colors[Math.floor(Math.random() * colors.length)];
        particleColors[j * 3] = (c >> 16 & 255) / 255;
        particleColors[j * 3 + 1] = (c >> 8 & 255) / 255;
        particleColors[j * 3 + 2] = (c & 255) / 255;
      }
      particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      particleGeo.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
      var particleMat = new THREE.PointsMaterial({ size: 0.04, transparent: true, opacity: 0.6, vertexColors: true, blending: THREE.AdditiveBlending });
      var particles = new THREE.Points(particleGeo, particleMat);
      scene.add(particles);

      // --- 3D Smoke ---
      function createSmokeTexture() {
        var size = 128;
        var c = document.createElement('canvas');
        c.width = size; c.height = size;
        var ctx = c.getContext('2d');
        var gradient = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
        gradient.addColorStop(0, 'rgba(150,150,170,0.12)');
        gradient.addColorStop(0.3, 'rgba(120,120,150,0.06)');
        gradient.addColorStop(0.6, 'rgba(90,90,120,0.02)');
        gradient.addColorStop(1, 'rgba(50,50,70,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);
        return new THREE.CanvasTexture(c);
      }

      var smokeTexture = createSmokeTexture();
      var smokeParticles = [];
      var smokeCount = isMobile ? 6 : 12;

      function SmokeParticle() {
        this.group = new THREE.Group();
        this.life = 0;
        this.maxLife = 6 + Math.random() * 6;
        this.alive = false;
        this.layers = [];
        var layerCount = 1 + Math.floor(Math.random() * 2);
        for (var l = 0; l < layerCount; l++) {
          var mat = new THREE.SpriteMaterial({ map: smokeTexture, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, color: new THREE.Color().setHSL(0, 0, 0.5 + Math.random() * 0.2) });
          var sprite = new THREE.Sprite(mat);
          sprite.scale.set(0.5, 0.5, 1);
          this.group.add(sprite);
          this.layers.push({ sprite: sprite, offsetX: (Math.random() - 0.5) * 0.3, offsetY: Math.random() * 0.2, offsetZ: (Math.random() - 0.5) * 0.2, scaleBase: 1 + Math.random() * 1 });
        }
        this.group.position.set(0, -6, -3);
        scene.add(this.group);
      }

      SmokeParticle.prototype.emit = function(x, y, z) {
        this.alive = true;
        this.life = 0;
        this.maxLife = 5 + Math.random() * 7;
        if (x === undefined) {
          x = Math.random() < 0.5 ? -7 - Math.random() * 3 : 7 + Math.random() * 3;
        }
        this.group.position.set(x, y || -6, z || -3 - Math.random() * 5);
        this.turbulenceOffset = Math.random() * 1000;
        this.riseSpeed = 0.3 + Math.random() * 0.5;
        this.driftX = x < 0 ? 0.1 + Math.random() * 0.2 : -0.1 - Math.random() * 0.2;
        this.driftZ = (Math.random() - 0.5) * 0.15;
        this.rotSpeed = (Math.random() - 0.5) * 0.5;
      };

      SmokeParticle.prototype.update = function(dt, time) {
        if (!this.alive) return;
        this.life += dt;
        var t = this.life / this.maxLife;
        if (t >= 1) { this.alive = false; this.group.visible = false; return; }
        this.group.visible = true;
        var fadeIn = Math.min(t * 4, 1);
        var fadeOut = 1 - Math.pow(t, 2);
        var opacity = fadeIn * fadeOut * 0.08;
        var scale = 1 + t * 2.5;
        var tx = time + this.turbulenceOffset;
        var turbX = Math.sin(tx * 0.7) * 0.3 + Math.sin(tx * 1.3) * 0.15;
        var turbZ = Math.cos(tx * 0.5) * 0.2 + Math.cos(tx * 1.1) * 0.1;
        this.group.position.y += this.riseSpeed * dt;
        this.group.position.x += (this.driftX + turbX * 0.1) * dt;
        this.group.position.z += (this.driftZ + turbZ * 0.05) * dt;
        for (var l = 0; l < this.layers.length; l++) {
          var layer = this.layers[l];
          var ls = (layer.scaleBase + t * 4) * scale;
          layer.sprite.scale.set(ls, ls * 0.8, 1);
          layer.sprite.material.opacity = opacity * (1 - l * 0.15);
          layer.sprite.position.set(layer.offsetX + turbX * t, layer.offsetY + t * 1.5, layer.offsetZ + turbZ * t);
        }
        this.group.rotation.z += this.rotSpeed * dt;
      };

      SmokeParticle.prototype.reset = function() {
        this.alive = false;
        this.group.visible = false;
        for (var l = 0; l < this.layers.length; l++) {
          this.layers[l].sprite.material.opacity = 0;
        }
      };

      for (var s = 0; s < smokeCount; s++) {
        var sp = new SmokeParticle();
        var edgeX = Math.random() < 0.5 ? -7 - Math.random() * 3 : 7 + Math.random() * 3;
        sp.emit(edgeX, -6 + Math.random() * 2, -3 - Math.random() * 5);
        sp.life = Math.random() * sp.maxLife;
        smokeParticles.push(sp);
      }

      // --- Mouse ---
      var mouse = { x: 0, y: 0 };
      document.addEventListener('mousemove', function(e) { mouse.x = (e.clientX / window.innerWidth) * 2 - 1; mouse.y = -(e.clientY / window.innerHeight) * 2 + 1; });

      // --- Animation Loop ---
      var time = 0;
      var clock = new THREE.Clock();
      function animate() {
        requestAnimationFrame(animate);
        var dt = Math.min(clock.getDelta(), 0.05);
        time += dt;

        shapes.forEach(function(m) {
          m.rotation.x += m.userData.rotX;
          m.rotation.y += m.userData.rotY;
          m.position.y = m.userData.baseY + Math.sin(time * m.userData.floatSpeed + m.userData.floatOffset) * m.userData.floatAmp;
        });

        var pos = particles.geometry.attributes.position.array;
        for (var k = 0; k < particleCount; k++) { pos[k * 3 + 1] -= 0.005; if (pos[k * 3 + 1] < -15) pos[k * 3 + 1] = 15; }
        particles.geometry.attributes.position.needsUpdate = true;

        for (var s = 0; s < smokeParticles.length; s++) {
          var sp = smokeParticles[s];
          sp.update(dt, time);
          if (!sp.alive) {
            var respawnX = Math.random() < 0.5 ? -7 - Math.random() * 3 : 7 + Math.random() * 3;
            sp.emit(respawnX, -6, -3 - Math.random() * 5);
          }
        }

        camera.position.x += (mouse.x * 0.5 - camera.position.x) * 0.03;
        camera.position.y += (-mouse.y * 0.5 - camera.position.y) * 0.03;
        camera.lookAt(0, 0, -2);
        renderer.render(scene, camera);
      }
      animate();
      window.addEventListener('resize', function() { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
    } catch(e) { console.warn('Three.js init failed:', e); }
  }

  // Mobile menu
  var toggleBtn = document.getElementById('checkbox');
  var mobileMenu = document.getElementById('mobile-menu');
  if (toggleBtn && mobileMenu) {
    toggleBtn.addEventListener('click', function() {
      mobileMenu.classList.toggle('hidden');
      mobileMenu.classList.toggle('open');
    });
  }

  // Scroll animations
  var observer = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting) { entry.target.classList.add('in-view'); }
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('[data-scroll]').forEach(function(el) { observer.observe(el); });

  // Scroll progress bar
  var progressBar = document.getElementById('scroll-progress');
  if (progressBar) {
    window.addEventListener('scroll', function() {
      var scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
      var scrollHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      var progress = (scrollTop / scrollHeight) * 100;
      progressBar.style.width = progress + '%';
    });
  }

  // Back to top button
  var backToTop = document.getElementById('back-to-top');
  if (backToTop) {
    window.addEventListener('scroll', function() {
      if (window.scrollY > 400) { backToTop.classList.add('visible'); }
      else { backToTop.classList.remove('visible'); }
    });
    backToTop.addEventListener('click', function() { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  // Typing effect
  var typingEl = document.getElementById('typing-text');
  if (typingEl) {
    var texts = JSON.parse(typingEl.getAttribute('data-texts'));
    var textIndex = 0, charIndex = 0, isDeleting = false;
    function typeLoop() {
      var current = texts[textIndex];
      if (isDeleting) {
        typingEl.textContent = current.substring(0, charIndex - 1);
        charIndex--;
      } else {
        typingEl.textContent = current.substring(0, charIndex + 1);
        charIndex++;
      }
      var speed = isDeleting ? 40 : 80;
      if (!isDeleting && charIndex === current.length) { speed = 2000; isDeleting = true; }
      else if (isDeleting && charIndex === 0) { isDeleting = false; textIndex = (textIndex + 1) % texts.length; speed = 400; }
      setTimeout(typeLoop, speed);
    }
    typeLoop();
  }

  // Skill bars animation
  var skillBars = document.querySelectorAll('.skill-bar');
  if (skillBars.length) {
    var skillObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) { entry.target.classList.add('animate'); }
      });
    }, { threshold: 0.3 });
    skillBars.forEach(function(bar) { skillObserver.observe(bar); });
  }
})();
