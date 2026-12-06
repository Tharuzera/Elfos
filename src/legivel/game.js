{
  const $ = (id) => document.getElementById(id);
  const box = $("game"),
    cv = $("cv"),
    ov = $("ov");
  if (!window.THREE) {
    ov.innerHTML =
      '<div class="card"><h2>Ops</h2><p>Não consegui carregar o motor 3D. Recarregue a página.</p></div>';
    throw 0;
  }
  const RI = (n) => Math.floor(Math.random() * Math.max(1, n)),
    rnd = (a, b) => a + Math.random() * (b - a),
    pick = (a) => a[RI(a.length)],
    lerp = (a, b, t) => a + (b - a) * t;
  // escala real em metros. Elfo ~0,95 m (olhos a 0,85; agachado 0,5)
  const C = 0.5,
    MW = 60,
    MH = 42,
    WW = 92,
    WH = 82,
    W = WW / C,
    H = WH / C,
    EYE = 0.85,
    EYE_C = 0.62,
    D4 = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
  const IW = 26,
    ID = 30,
    IZ = 50,
    ix = (i) => 2 + i * 30;
  // células: 0 chão de fora, 1 parede, 2 móvel baixo/obstáculo, 3 chão de casa, 4 caçamba, 5 parede da caçamba, 6 armário, 7 móvel alto
  const PR = 0.3,
    PLAYER = { 0: 1, 3: 1, 4: 1 },
    BLOCKSIGHT = { 1: 1, 5: 1, 6: 1, 7: 1 };
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050304);
  scene.fog = new THREE.Fog(0x000000, 6, 45);
  const cam = new THREE.PerspectiveCamera(74, 16 / 9, 0.06, 120);
  cam.rotation.order = "YXZ";
  scene.add(cam);
  const amb = new THREE.AmbientLight(0x8090c0, 0.4);
  scene.add(amb);
  const sun = new THREE.DirectionalLight(0xffa070, 0.6);
  sun.position.set(-20, 12, 8);
  scene.add(sun);
  const flash = new THREE.SpotLight(0xfff1d0, 1.7, 16, 0.5, 0.45, 1.2);
  flash.position.set(0.12, -0.08, 0);
  cam.add(flash);
  flash.target.position.set(0, 0, -1);
  cam.add(flash.target);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader:
      "varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader:
      "uniform vec3 top;uniform vec3 bot;varying float h;void main(){gl_FragColor=vec4(mix(bot,top,pow(clamp(h,0.0,1.0),0.55)),1.0);}",
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 12), skyMat);
  scene.add(sky);
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 2,
    sizeAttenuation: false,
    transparent: true,
    fog: false,
  });
  sky.add(
    new THREE.Points(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          Array.from({ length: 600 }, () => {
            const a = Math.random() * 6.28,
              e = rnd(0.15, 1.4);
            return [Math.cos(a) * Math.cos(e) * 85, Math.sin(e) * 85, Math.sin(a) * Math.cos(e) * 85];
          }).flat(),
          3,
        ),
      ),
      starMat,
    ),
  );
  const ro = new ResizeObserver(() => {
    const w = box.clientWidth,
      h = box.clientHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  });
  ro.observe(box);
  const ph = (c, e) => new THREE.MeshPhongMaterial({ color: c, emissive: e || 0, shininess: 6 });
  const basic = (c) => new THREE.MeshBasicMaterial({ color: c });
  let level;
  const mesh = (geo, mat, x, y, z, par) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    (par || level).add(m);
    return m;
  };
  const bx = (w, h, d, x, y, z, c, par) =>
    mesh(new THREE.BoxGeometry(w, h, d), typeof c === "number" ? ph(c) : c, x, y, z, par);
  const stripe = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#e2e2e2";
    for (let i = 0; i < 64; i += 8) g.fillRect(0, i, 64, 2);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    return t;
  })();
  // ---------- grade ----------
  let grid,
    HG,
    ROOM,
    RES,
    REACH,
    houses = [],
    mains = [],
    interiors = [],
    rooms = [],
    doors = [],
    closets = [],
    presents = [],
    mons = [];
  const T = (x, z) => (x < 0 || z < 0 || x >= W || z >= H ? 2 : grid[x * H + z]);
  const setT = (x, z, t) => {
    if (x >= 0 && z >= 0 && x < W && z < H) grid[x * H + z] = t;
  };
  const cellOf = (x, z) => Math.floor(x / C) * H + Math.floor(z / C);
  function fill(x0, z0, x1, z1, t) {
    for (let x = Math.round(x0 / C); x < Math.round(x1 / C); x++)
      for (let z = Math.round(z0 / C); z < Math.round(z1 / C); z++) setT(x, z, t);
  }
  const ok = (allow, x, z) => !!allow[T(x, z)];
  function blocked(x, z, r, allow) {
    return (
      !ok(allow, Math.floor((x - r) / C), Math.floor((z - r) / C)) ||
      !ok(allow, Math.floor((x + r) / C), Math.floor((z - r) / C)) ||
      !ok(allow, Math.floor((x - r) / C), Math.floor((z + r) / C)) ||
      !ok(allow, Math.floor((x + r) / C), Math.floor((z + r) / C))
    );
  }
  function moveEnt(e, dx, dz, r, allow) {
    let m = 0;
    if (!blocked(e.x + dx, e.z, r, allow)) {
      e.x += dx;
      m += Math.abs(dx);
    }
    if (!blocked(e.x, e.z + dz, r, allow)) {
      e.z += dz;
      m += Math.abs(dz);
    }
    return m;
  }
  function los(ax, az, bx_, bz) {
    const d = Math.hypot(bx_ - ax, bz - az),
      n = Math.ceil(d / 0.25);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (BLOCKSIGHT[T(Math.floor((ax + (bx_ - ax) * t) / C), Math.floor((az + (bz - az) * t) / C))])
        return false;
    }
    return true;
  }
  function bfsInto(arr, c0, allow) {
    arr.fill(-1);
    const q = [c0];
    arr[c0] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h],
        x = (c / H) | 0,
        z = c % H;
      for (const [a, b] of D4) {
        const nx = x + a,
          nz = z + b,
          n = nx * H + nz;
        if (allow[T(nx, nz)] && arr[n] < 0) {
          arr[n] = arr[c] + 1;
          q.push(n);
        }
      }
    }
  }
  const TRAILER = { door: { x: 8.3, z: 21 }, pc: { x: 3.75, z: 21 } };
  const inTrailer = () => P.where < 0 && T(Math.floor(P.x / C), Math.floor(P.z / C)) === 4;
  // ---------- interior: planta clássica (corredor em cruz + cômodos com portas) ----------
  const NAMES = {
    living: "Sala de estar",
    kitchen: "Cozinha",
    dining: "Sala de jantar",
    bed: "Quarto",
    kids: "Quarto das crianças",
    office: "Escritório",
    bath: "Banheiro",
    laundry: "Lavanderia",
    hall: "Corredor",
  };
  const KCOL = {
    living: [0x9a7050, 0x4a3428],
    kitchen: [0xc0b888, 0xd8d0c0],
    dining: [0x8a4a48, 0x5a3a26],
    bed: [0x6a7aa0, 0x5a4a5a],
    kids: [0x9ab07a, 0x6a5a7a],
    office: [0x5a6a5a, 0x4a3a2a],
    bath: [0xa8c8d0, 0xe0e8ec],
    laundry: [0xa0a0a0, 0xb0b0b0],
    hall: [0xb0a080, 0x6a4a2a],
  };
  function newRoom(area, kind, x, z, w, d, name) {
    const r = {
      id: rooms.length,
      area,
      kind,
      name: name || NAMES[kind],
      x,
      z,
      w,
      d,
      conn: false,
      furn: [],
      cx: (x + w / 2) * C,
      cz: (z + d / 2) * C,
    };
    rooms.push(r);
    for (let a = x; a < x + w; a++)
      for (let b = z; b < z + d; b++) {
        setT(a, b, 3);
        ROOM[a * H + b] = r.id;
      }
    return r;
  }
  function tryDoor(r, pred) {
    const c = [],
      sides = [
        [r.w, (k) => [r.x + k, r.z - 1, r.x + k, r.z - 2], 0],
        [r.w, (k) => [r.x + k, r.z + r.d, r.x + k, r.z + r.d + 1], 0],
        [r.d, (k) => [r.x - 1, r.z + k, r.x - 2, r.z + k], 1],
        [r.d, (k) => [r.x + r.w, r.z + k, r.x + r.w + 1, r.z + k], 1],
      ];
    for (const [n, f, v] of sides)
      for (let k = 1; k < n - 2; k++) {
        const a = f(k),
          b = f(k + 1);
        if (T(a[0], a[1]) === 1 && T(b[0], b[1]) === 1) {
          const ra = ROOM[a[2] * H + a[3]],
            rb = ROOM[b[2] * H + b[3]];
          if (ra >= 0 && ra === rb && ra !== r.id && pred(rooms[ra])) c.push([a, b, v]);
        }
      }
    if (!c.length) return false;
    const [a, b, v] = pick(c);
    for (const q of [a, b]) {
      setT(q[0], q[1], 3);
      ROOM[q[0] * H + q[1]] = r.id;
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = -2; dz <= 2; dz++) {
          const X = q[0] + dx,
            Z = q[1] + dz;
          if (X >= 0 && Z >= 0 && X < W && Z < H) RES[X * H + Z] = 1;
        }
    }
    doors.push({ x: ((a[0] + b[0] + 1) / 2) * C, z: ((a[1] + b[1] + 1) / 2) * C, v });
    return true;
  }
  function genInterior(i) {
    const ox = ix(i),
      oz = IZ,
      cx0 = ox / C,
      cz0 = oz / C,
      nw = IW / C,
      nd = ID / C;
    fill(ox, oz, ox + IW, oz + ID, 1);
    const hx0 = cx0 + 22 + RI(7),
      hx1 = hx0 + 2,
      cz = cz0 + 18 + RI(14),
      cz1 = cz + 2;
    const hall = newRoom(i, "hall", hx0, cz0 + 1, 3, nd - 2),
      cross = newRoom(i, "hall", cx0 + 1, cz, nw - 2, 3);
    hall.conn = cross.conn = true;
    const Q = [
      { x: cx0 + 1, z: cz0 + 1, w: hx0 - cx0 - 2, d: cz - cz0 - 2 },
      { x: hx1 + 2, z: cz0 + 1, w: cx0 + nw - hx1 - 3, d: cz - cz0 - 2 },
      { x: cx0 + 1, z: cz1 + 2, w: hx0 - cx0 - 2, d: cz0 + nd - cz1 - 3 },
      { x: hx1 + 2, z: cz1 + 2, w: cx0 + nw - hx1 - 3, d: cz0 + nd - cz1 - 3 },
    ];
    const leaves = [],
      split = (r) => {
        const cw = r.w >= 19,
          cd = r.d >= 19;
        if ((r.w > 20 && cw) || (r.d > 20 && cd)) {
          if (cw && (!cd || r.w >= r.d)) {
            const s = 9 + RI(r.w - 18);
            split({ x: r.x, z: r.z, w: s, d: r.d });
            split({ x: r.x + s + 1, z: r.z, w: r.w - s - 1, d: r.d });
          } else {
            const s = 9 + RI(r.d - 18);
            split({ x: r.x, z: r.z, w: r.w, d: s });
            split({ x: r.x, z: r.z + s + 1, w: r.w, d: r.d - s - 1 });
          }
        } else leaves.push(r);
      };
    Q.forEach(split);
    leaves.sort((a, b) => b.w * b.d - a.w * a.d);
    const mid = ["bed", "kids", "office", "bed", "bed", "office", "kids", "bed"];
    let mi = 0,
      firstBed = true;
    const rs = leaves.map((l, k) => {
      let kind =
        k < 3
          ? ["living", "kitchen", "dining"][k]
          : leaves.length > 5 && k === leaves.length - 1
            ? "bath"
            : leaves.length > 5 && k === leaves.length - 2
              ? "laundry"
              : mid[mi++ % mid.length];
      let name;
      if (kind === "bed") {
        name = firstBed ? "Quarto do casal" : "Quarto de hóspedes";
        firstBed = false;
      }
      return newRoom(i, kind, l.x, l.z, l.w, l.d, name);
    });
    for (const r of rs) if (tryDoor(r, (o) => o.kind === "hall")) r.conn = true;
    let ch = true;
    while (ch) {
      ch = false;
      for (const r of rs)
        if (!r.conn && tryDoor(r, (o) => o.conn && o.kind !== "hall" && o.area === i)) {
          r.conn = true;
          ch = true;
        }
    }
    for (const r of rs) if (Math.random() < 0.25) tryDoor(r, (o) => o.kind !== "hall" && o.area === i);
    const ex = (hx0 + 1.5) * C,
      ez = (cz0 + nd - 1) * C;
    return {
      i,
      ox,
      oz,
      col: 0,
      entry: { x: ex, z: ez - 1.1 },
      exit: { x: ex, z: ez - 0.35 },
      doorZ: ez,
      resN: 0,
    };
  }
  // ---------- móveis ----------
  const FURN = {
    living: [
      ["sofa", 5, 2, 0.85, 0x7a3a3a],
      ["tree", 2, 2, 1.6, 0],
      ["shelf", 3, 1, 2, 0x5a3a22],
      ["tv", 4, 1, 0.5, 0x3a2a1a],
      ["arm", 2, 2, 0.8, 0x6a5a3a],
      ["ctable", 3, 2, 0.45, 0x6a4a2a, "c"],
      ["box", 1, 1, 0.5, 0xb08a5a],
    ],
    kitchen: [
      ["counter", 6, 1, 0.9, 0xd8d0b8],
      ["fridge", 2, 2, 1.9, 0xe8e8e8],
      ["counter", 4, 1, 0.9, 0xd8d0b8],
      ["stove", 2, 1, 0.9, 0x3a3a3a],
      ["ktable", 3, 3, 0.75, 0x8a6a4a, "c"],
    ],
    dining: [
      ["dtable", 5, 3, 0.75, 0x5a3a22, "c"],
      ["hutch", 4, 1, 1.9, 0x4a2a1a],
      ["cab", 3, 1, 1, 0x5a3a22],
      ["box", 1, 1, 0.5, 0xb08a5a],
    ],
    bed: [
      ["bed", 4, 4, 0.5, 0x8a8ab0],
      ["closet", 3, 1, 2, 0x5a3a22],
      ["dresser", 3, 1, 1, 0x6a4a2a],
      ["night", 1, 1, 0.5, 0x6a4a2a],
      ["box", 1, 1, 0.5, 0xb08a5a],
    ],
    kids: [
      ["bedS", 2, 4, 0.5, 0xd08a4a],
      ["closet", 3, 1, 2, 0x6a8ab0],
      ["toys", 2, 1, 0.5, 0xd04a4a],
      ["shelf", 2, 1, 1.5, 0xe0c060],
      ["box", 1, 1, 0.5, 0x5a9ad0],
      ["box", 1, 1, 0.5, 0xd0d04a],
    ],
    office: [
      ["desk", 3, 2, 0.75, 0x5a3a22],
      ["shelf", 3, 1, 2, 0x4a3020],
      ["shelf", 2, 1, 2, 0x4a3020],
      ["file", 1, 1, 1.2, 0x7a7a7a],
      ["box", 1, 1, 0.5, 0xb08a5a],
      ["box", 1, 1, 0.5, 0xb08a5a],
    ],
    bath: [
      ["tub", 4, 2, 0.55, 0xf0f0f0],
      ["toilet", 1, 1, 0.45, 0xf0f0f0],
      ["sink", 2, 1, 0.85, 0xe8e8e8],
    ],
    laundry: [
      ["washer", 2, 2, 0.9, 0xf0f0f0],
      ["washer", 2, 2, 0.9, 0xe0e0e0],
      ["shelf", 3, 1, 1.8, 0x7a7a7a],
      ["box", 1, 1, 0.5, 0xb08a5a],
    ],
  };
  const TOPS = {
    bed: 0.5,
    bedS: 0.5,
    ctable: 0.48,
    ktable: 0.78,
    dtable: 0.78,
    desk: 0.78,
    counter: 0.9,
    cab: 1,
    dresser: 1,
    night: 0.5,
    sofa: 0.42,
    toys: 0.5,
    box: 0.5,
    washer: 0.9,
  };
  function placeFurn(r, spec) {
    const [k, L, D, h, col, mode] = spec;
    for (let t = 0; t < 30; t++) {
      let x,
        z,
        w,
        d,
        side = -1;
      if (mode === "c") {
        w = L;
        d = D;
        if (r.w - 4 < w || r.d - 4 < d) return;
        x = r.x + 2 + RI(r.w - 3 - w);
        z = r.z + 2 + RI(r.d - 3 - d);
      } else {
        side = RI(4);
        if (side < 2) {
          w = L;
          d = D;
          if (L > r.w - 1) continue;
          x = r.x + RI(r.w - L + 1);
          z = side === 0 ? r.z : r.z + r.d - D;
        } else {
          w = D;
          d = L;
          if (L > r.d - 1) continue;
          z = r.z + RI(r.d - L + 1);
          x = side === 2 ? r.x : r.x + r.w - D;
        }
      }
      let good = true;
      for (let a = x - 1; a <= x + w && good; a++)
        for (let b = z - 1; b <= z + d && good; b++) {
          const inR = a >= x && a < x + w && b >= z && b < z + d,
            c = a * H + b;
          if (inR) {
            if (T(a, b) !== 3 || ROOM[c] !== r.id || RES[c]) good = false;
          } else if (ROOM[c] === r.id && T(a, b) !== 3) good = false;
        }
      if (!good) continue;
      const ty = k === "closet" ? 6 : h > 1.3 ? 7 : 2;
      for (let a = x; a < x + w; a++)
        for (let b = z; b < z + d; b++) {
          setT(a, b, ty);
          HG[a * H + b] = h;
        }
      const f = { k, x, z, w, d, side, h, top: TOPS[k] };
      furnMesh(f, col);
      r.furn.push(f);
      return f;
    }
  }
  function furnMesh(f, col) {
    const sw = f.w * C,
      sd = f.d * C,
      mx = (f.x + f.w / 2) * C,
      mz = (f.z + f.d / 2) * C,
      s = f.side,
      nx = s === 2 ? -1 : s === 3 ? 1 : 0,
      nz = s === 0 ? -1 : s === 1 ? 1 : 0,
      M = ph(col),
      Z = !!nz;
    const back = (t, h, y, c) =>
      bx(
        Z ? sw * 0.95 : t,
        h,
        Z ? t : sd * 0.95,
        mx + nx * (sw / 2 - t / 2),
        y,
        mz + nz * (sd / 2 - t / 2),
        c || M,
      );
    switch (f.k) {
      case "sofa":
      case "arm":
        bx(sw * 0.95, 0.42, sd * 0.95, mx, 0.21, mz, M);
        back(0.25, 0.85, 0.425);
        break;
      case "bed":
      case "bedS":
        bx(sw * 0.95, 0.3, sd * 0.95, mx, 0.15, mz, 0x5a3a22);
        bx(sw * 0.9, 0.18, sd * 0.9, mx, 0.39, mz, 0xeeeeee);
        bx(
          Z ? sw * 0.92 : sw * 0.6,
          0.06,
          Z ? sd * 0.6 : sd * 0.92,
          mx - nx * sw * 0.15,
          0.5,
          mz - nz * sd * 0.15,
          M,
        );
        bx(
          Z ? sw * 0.6 : 0.35,
          0.1,
          Z ? 0.35 : sd * 0.6,
          mx + nx * (sw / 2 - 0.35),
          0.53,
          mz + nz * (sd / 2 - 0.35),
          0xffffff,
        );
        back(0.08, 0.95, 0.475, 0x4a2a1a);
        break;
      case "ctable":
      case "ktable":
      case "dtable":
      case "desk": {
        const top = f.top - 0.03;
        bx(sw * 0.95, 0.05, sd * 0.95, mx, top, mz, M);
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          bx(
            0.06,
            top,
            0.06,
            mx + a * ((sw * 0.95) / 2 - 0.05),
            top / 2,
            mz + b * ((sd * 0.95) / 2 - 0.05),
            M,
          );
        if (f.k !== "ctable") {
          const cc = ph(0x6a4a2a);
          for (const [a, b] of f.k === "desk"
            ? [[-nx, -nz]]
            : [
                [-1, 0],
                [1, 0],
                [0, -1],
                [0, 1],
              ]) {
            const cxp = mx + a * (sw / 2 + 0.25),
              czp = mz + b * (sd / 2 + 0.25);
            bx(0.4, 0.45, 0.4, cxp, 0.225, czp, cc);
          }
        }
        break;
      }
      case "tv":
        bx(sw * 0.9, 0.5, sd * 0.9, mx, 0.25, mz, M);
        bx(Z ? sw * 0.7 : 0.06, 0.5, Z ? 0.06 : sd * 0.7, mx, 0.78, mz, ph(0x0a0a10, 0x101a3a));
        break;
      case "closet":
        bx(sw * 0.95, 2, sd * 0.95, mx, 1, mz, M);
        bx(
          Z ? 0.03 : 0.01,
          1.8,
          Z ? 0.01 : 0.03,
          mx - nx * ((sw * 0.95) / 2 + 0.005),
          1,
          mz - nz * ((sd * 0.95) / 2 + 0.005),
          basic(0x1a0e06),
        );
        break;
      case "tree": {
        const tx = mx,
          tz = mz;
        bx(0.12, 0.3, 0.12, tx, 0.15, tz, 0x5a3a1a);
        mesh(new THREE.ConeGeometry(0.55, 1.5, 10), ph(0x1f6a35), tx, 1.05, tz);
        for (let i = 0; i < 10; i++) {
          const a = i * 2.4,
            r = 0.5 - i * 0.045;
          mesh(
            new THREE.SphereGeometry(0.035),
            basic(pick([0xff4040, 0xffe060, 0x60c0ff])),
            tx + Math.cos(a) * r,
            0.45 + i * 0.12,
            tz + Math.sin(a) * r,
          );
        }
        mesh(new THREE.SphereGeometry(0.07), basic(0xffe060), tx, 1.85, tz);
        break;
      }
      case "tub":
        bx(sw * 0.95, 0.55, sd * 0.95, mx, 0.275, mz, M);
        bx(sw * 0.8, 0.01, sd * 0.8, mx, 0.56, mz, 0x9ac8e0);
        break;
      case "toilet":
        bx(0.38, 0.42, 0.5, mx, 0.21, mz, M);
        back(0.15, 0.75, 0.375);
        break;
      case "fridge":
        bx(sw * 0.9, 1.9, sd * 0.9, mx, 0.95, mz, M);
        bx(
          Z ? sw * 0.6 : 0.02,
          0.02,
          Z ? 0.02 : sd * 0.6,
          mx - nx * sd * 0.45,
          1.2,
          mz - nz * sd * 0.45,
          0x999999,
        );
        break;
      case "stove":
        bx(sw * 0.95, 0.9, sd * 0.95, mx, 0.45, mz, M);
        bx(sw * 0.8, 0.01, sd * 0.8, mx, 0.91, mz, 0x111111);
        break;
      case "shelf":
      case "hutch":
        bx(sw * 0.95, f.h, sd * 0.95, mx, f.h / 2, mz, M);
        for (let y = 0.4; y < f.h; y += 0.45)
          bx(
            Z ? sw * 0.85 : 0.02,
            0.06,
            Z ? 0.02 : sd * 0.85,
            mx - nx * (Z ? 0 : sd * 0.48),
            y,
            mz - nz * (Z ? sd * 0.48 : 0),
            pick([0xa03030, 0x3060a0, 0xd0b040, 0x308050]),
          );
        break;
      default:
        bx(sw * 0.92, f.h, sd * 0.92, mx, f.h / 2, mz, M);
    }
  }
  function furnish(I) {
    for (const r of rooms) {
      if (r.area !== I.i || r.kind === "hall") continue;
      for (const s of FURN[r.kind]) placeFurn(r, s);
      for (const f of r.furn)
        if (f.k === "closet") {
          const fx = (f.x + f.w / 2) * C,
            fz = (f.z + f.d / 2) * C,
            nx = f.side === 2 ? -1 : f.side === 3 ? 1 : 0,
            nz = f.side === 0 ? -1 : f.side === 1 ? 1 : 0;
          closets.push({
            g: null,
            f,
            area: I.i,
            x: fx,
            z: fz,
            yaw: Math.atan2(nx, nz),
            ex: fx - nx * ((f.w * C) / 2 + 0.45),
            ez: fz - nz * ((f.d * C) / 2 + 0.45),
          });
        }
    }
  }
  // ---------- mapa ----------
  function build() {
    if (level) scene.remove(level);
    level = new THREE.Group();
    scene.add(level);
    grid = new Uint8Array(W * H);
    HG = new Float32Array(W * H).fill(3);
    ROOM = new Int16Array(W * H).fill(-1);
    RES = new Uint8Array(W * H);
    houses = [];
    interiors = [];
    rooms = [];
    doors = [];
    closets = [];
    fill(0, MH, WW, WH, 2);
    fill(MW, 0, WW, MH, 2);
    fill(0, 0, MW, 0.5, 2);
    fill(0, MH - 0.5, MW, MH, 2);
    fill(0, 0, 0.5, MH, 2);
    fill(MW - 0.5, 0, MW, MH, 2);
    const cols = [0xe8e4dc, 0x6a8ab0, 0xd8c070, 0x8aa0b8, 0xc8b0a0, 0x9ab090];
    let k = 0;
    for (const north of [true, false])
      for (const x of [12, 26, 40]) {
        const z = north ? 3 : 29,
          h = {
            x,
            z,
            w: 10,
            d: 10,
            north,
            col: cols[k++],
            face: north ? 13 : 29,
            s: north ? 1 : -1,
            pz0: north ? 13 : 26.5,
            pz1: north ? 15.5 : 29,
          };
        fill(x, z, x + 10, z + 10, 1);
        h.door = { x: x + 5, z: north ? 14 : 28 };
        const fr = north ? 15 : 26.5;
        fill(x + 2, fr, x + 4.5, fr + 0.5, 2);
        fill(x + 5.5, fr, x + 8, fr + 0.5, 2);
        fill(x + 2, h.pz0, x + 2.5, h.pz1, 2);
        fill(x + 7.5, h.pz0, x + 8, h.pz1, 2);
        houses.push(h);
      }
    mains = houses
      .slice()
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    mains.forEach((h, i) => {
      h.main = i;
    });
    fill(3, 19.5, 8, 22.5, 5);
    fill(3.5, 20, 7.5, 22, 4);
    fill(7.5, 20.5, 8, 21.5, 4);
    fill(0.5, 19.5, 3, 22.5, 2);
    fill(3.5, 20.5, 4, 21.5, 2);
    const trees = [
        [9, 14.5],
        [24, 14.5],
        [38, 14.5],
        [54, 14.5],
        [9, 27.5],
        [24, 27.5],
        [38, 27.5],
        [54, 27.5],
      ],
      cars = [
        [17, 18.2, 21.2, 19.8],
        [33, 22.2, 37.2, 23.8],
        [47, 18.2, 51.2, 19.8],
      ];
    for (const [x, z] of trees) fill(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 2);
    for (const c of cars) fill(...c, 2);
    for (let i = 0; i < 3; i++) interiors.push(genInterior(i));
    interiors.forEach(furnish);
    REACH = new Uint8Array(W * H);
    const tmpD = new Int16Array(W * H);
    for (const I of interiors) {
      bfsInto(tmpD, cellOf(I.entry.x, I.entry.z), PLAYER);
      for (let c = 0; c < W * H; c++) if (tmpD[c] >= 0) REACH[c] = 1;
    }
    // chão de fora
    const flat = (w, d, x, z, c, y) => {
      mesh(new THREE.PlaneGeometry(w, d), ph(c), x, y || 0, z).rotation.x = -Math.PI / 2;
    };
    flat(MW + 30, MH + 16, MW / 2, MH / 2, 0x2a3a22);
    flat(MW, 6, MW / 2, 21, 0x26282e, 0.02);
    flat(MW, 1.5, MW / 2, 17.25, 0x7a7a80, 0.04);
    flat(MW, 1.5, MW / 2, 24.75, 0x7a7a80, 0.04);
    for (let x = 2; x < MW; x += 4) flat(1.6, 0.12, x, 21, 0xd8c060, 0.04);
    for (const h of houses) flat(1.2, h.north ? 1 : 2.5, h.x + 5, h.north ? 16 : 25.75, 0x8a8a8a, 0.06);
    const wood = ph(0x5a4030);
    bx(MW, 1.2, 0.1, MW / 2, 0.6, 0.25, wood);
    bx(MW, 1.2, 0.1, MW / 2, 0.6, MH - 0.25, wood);
    bx(0.1, 1.2, MH, 0.25, 0.6, MH / 2, wood);
    bx(0.1, 1.2, MH, MW - 0.25, 0.6, MH / 2, wood);
    // paredes instanciadas
    const open = (x, z) => {
        if (x < 0 || z < 0 || x >= W || z >= H) return false;
        const t = grid[x * H + z];
        if (t === 1 || t === 5) return false;
        if (t === 2 && ROOM[x * H + z] < 0 && (x * C >= MW || z * C >= MH)) return false;
        return true;
      },
      vis = (x, z) => {
        for (let a = -1; a < 2; a++)
          for (let b = -1; b < 2; b++) if ((a || b) && open(x + a, z + b)) return true;
        return false;
      },
      G3 = [[], [], []];
    for (let x = 0; x < W; x++)
      for (let z = 0; z < H; z++) {
        const t = grid[x * H + z];
        if (t === 5) G3[2].push([x, z]);
        else if (t === 1 && vis(x, z)) G3[z * C < MH ? 0 : 1].push([x, z]);
      }
    const HT = [5.4, 2.7, 2.3],
      MT = [
        new THREE.MeshPhongMaterial({ map: stripe, shininess: 4 }),
        new THREE.MeshPhongMaterial({ shininess: 4 }),
        ph(0x6a3a18),
      ],
      dd = new THREE.Object3D(),
      col = new THREE.Color();
    G3.forEach((A, g) => {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(C, HT[g], C), MT[g], A.length);
      A.forEach(([x, z], i) => {
        dd.position.set(x * C + C / 2, HT[g] / 2, z * C + C / 2);
        dd.updateMatrix();
        im.setMatrixAt(i, dd.matrix);
        if (g === 0) {
          const mx = x * C,
            mz = z * C,
            h = houses.find((h) => mx >= h.x - 0.01 && mx < h.x + h.w && mz >= h.z - 0.01 && mz < h.z + h.d);
          col.setHex(h ? h.col : 0x999999);
          im.setColorAt(i, col);
        } else if (g === 1) {
          let kind = "hall";
          for (const [a, b] of D4) {
            const r = ROOM[(x + a) * H + z + b];
            if (r >= 0 && T(x + a, z + b) !== 1) {
              kind = rooms[r].kind;
              if (kind !== "hall") break;
            }
          }
          col.setHex(KCOL[kind][0]);
          im.setColorAt(i, col);
        }
      });
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      level.add(im);
    });
    // casas por fora
    for (const h of houses) {
      const s = h.s,
        fz = h.face,
        m = h.main != null;
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.lineTo(h.d + 0.8, 0);
      sh.lineTo(h.d / 2 + 0.4, 2.8);
      sh.lineTo(0, 0);
      const rg = new THREE.ExtrudeGeometry(sh, { depth: h.w + 0.8, bevelEnabled: false });
      rg.rotateY(Math.PI / 2);
      const roof = new THREE.Mesh(rg, ph(pick([0x3a3a40, 0x5a2a24, 0x2a3040, 0x4a3a2a])));
      roof.position.set(h.x - 0.4, 5.4, h.z + h.d + 0.4);
      level.add(roof);
      bx(h.w + 0.1, 0.15, 0.12, h.x + 5, 2.9, fz + s * 0.07, 0xf0ece0);
      const win = (x, y, z, ry, lit) => {
        const n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
        const fr = bx(ry % Math.PI ? 0.04 : 1.15, 1.45, ry % Math.PI ? 1.15 : 0.04, x, y, z, 0xf0ece0);
        fr.position.addScaledVector(n, 0.02);
        const w = mesh(
          new THREE.PlaneGeometry(1, 1.3),
          basic(lit ? pick([0xffc060, 0xff9a40, 0xffd890]) : 0x1a1e30),
          x,
          y,
          z,
        );
        w.rotation.y = ry;
        w.position.addScaledVector(n, 0.055);
      };
      const ry = h.north ? 0 : Math.PI;
      for (const wx of [h.x + 3, h.x + 7]) win(wx, 1.5, fz, ry, Math.random() < 0.8);
      for (const wx of [h.x + 2, h.x + 5, h.x + 8]) win(wx, 4.1, fz, ry, Math.random() < 0.6);
      for (const sx of [h.x, h.x + h.w])
        for (const y of [1.5, 4.1])
          win(sx, y, h.z + 5, sx < h.x + 1 ? -Math.PI / 2 : Math.PI / 2, Math.random() < 0.5);
      bx(1, 2.1, 0.08, h.x + 5, 1.05, fz + s * 0.04, m ? 0x7a1a1a : 0x3a3a4a);
      mesh(new THREE.SphereGeometry(0.04), basic(0xd0b050), h.x + 5.35, 1, fz + s * 0.1);
      const pzc = (h.pz0 + h.pz1) / 2,
        pf = h.north ? h.pz1 : h.pz0;
      bx(6, 0.3, 2.5, h.x + 5, 0.15, pzc, 0x9a9aa0);
      bx(6.6, 0.12, 2.9, h.x + 5, 2.85, pzc + s * 0.1, 0xe8e4dc);
      const white = ph(0xf4f0e8);
      for (const cx of [h.x + 2.25, h.x + 7.75]) bx(0.16, 2.55, 0.16, cx, 1.55, pf - s * 0.25, white);
      for (const [a, b] of [
        [h.x + 2.25, h.x + 4.5],
        [h.x + 5.5, h.x + 7.75],
      ]) {
        bx(b - a, 0.07, 0.07, (a + b) / 2, 1.15, pf - s * 0.25, white);
        for (let x = a + 0.15; x < b; x += 0.3) bx(0.04, 0.8, 0.04, x, 0.7, pf - s * 0.25, white);
      }
      for (const sx of [h.x + 2.25, h.x + 7.75]) {
        bx(0.07, 0.07, 2.3, sx, 1.15, pzc, white);
        for (let z = h.pz0 + 0.2; z < h.pz1; z += 0.3) bx(0.04, 0.8, 0.04, sx, 0.7, z, white);
      }
      bx(1.1, 0.1, 0.4, h.x + 5, 0.2, pf + s * 0.2, 0x9a9aa0);
      bx(1.1, 0.1, 0.4, h.x + 5, 0.1, pf + s * 0.6, 0x9a9aa0);
      if (m) {
        const wr = mesh(new THREE.TorusGeometry(0.17, 0.06, 6, 14), ph(0x1f6a35), h.x + 5, 1.7, fz + s * 0.1);
        wr.rotation.y = ry;
        mesh(new THREE.SphereGeometry(0.1), basic(0xffe9a0), h.x + 5.8, 2.5, fz + s * 0.15);
        const l = new THREE.PointLight(0xffc880, 1, 7);
        l.position.set(h.x + 5.6, 2.4, fz + s * 1.1);
        level.add(l);
        for (let i = 0; i < 14; i++)
          mesh(
            new THREE.SphereGeometry(0.045),
            basic(pick([0xff3030, 0x30ff60, 0xffe040, 0x40a0ff])),
            h.x + 2 + (i * 6) / 13,
            2.75,
            pf + s * 0.15,
          );
      }
    }
    for (const [x, z] of trees) {
      bx(0.3, 2.4, 0.3, x, 1.2, z, 0x3a2618);
      for (let i = 0; i < 3; i++)
        mesh(
          new THREE.SphereGeometry(rnd(1.1, 1.5), 10, 8),
          ph(pick([0xc8401a, 0xe0602a, 0xa82a1a, 0xd04820])),
          x + rnd(-0.6, 0.6),
          rnd(3, 4),
          z + rnd(-0.6, 0.6),
        );
    }
    for (const [x0, z0, x1] of cars) {
      const c = ph(pick([0x6a8ab0, 0x8a2a2a, 0xb0b0b0, 0x3a6a8a])),
        cxm = (x0 + x1) / 2,
        czm = z0 + 0.8;
      bx(4.1, 0.7, 1.6, cxm, 0.55, czm, c);
      bx(2.2, 0.55, 1.45, cxm - 0.2, 1.17, czm, ph(0x1a2028));
      for (const a of [-1.3, 1.3])
        for (const b of [-0.75, 0.75]) {
          const wl = mesh(
            new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12),
            ph(0x111111),
            cxm + a,
            0.32,
            czm + b,
          );
          wl.rotation.x = Math.PI / 2;
        }
    }
    for (const [x, z] of [
      [30, 16.9],
      [17, 25.1],
      [46, 25.1],
    ]) {
      bx(0.1, 4.2, 0.1, x, 2.1, z, 0x30343c);
      mesh(new THREE.SphereGeometry(0.2), basic(0xffd8a0), x, 4.2, z);
      const l = new THREE.PointLight(0xffb870, 1.1, 14);
      l.position.set(x, 4, z);
      level.add(l);
    }
    // caçamba presa ao trenó + computador
    bx(5, 0.12, 3, 5.5, 2.36, 21, 0x6a3a14);
    flat(4, 2, 5.5, 21, 0x5a3a22, 0.07);
    const tl = new THREE.PointLight(0xff9a40, 0.55, 7);
    tl.position.set(5, 2, 21);
    level.add(tl);
    for (const z of [19.5, 22.5]) bx(5.6, 0.12, 0.12, 5.3, 0.06, z, 0xc9a24a);
    const red = ph(0x8a1424, 0x200005);
    bx(2.2, 0.9, 2.6, 1.8, 0.6, 21, red);
    bx(0.3, 1.2, 2.6, 1, 1.2, 21, red);
    const pk = mesh(new THREE.SphereGeometry(0.6, 16, 12), ph(0xff7a1a, 0x9a3000), 1.6, 1.6, 21);
    pk.scale.y = 0.8;
    for (const z of [20.8, 21.2]) {
      const e = mesh(new THREE.ConeGeometry(0.08, 0.12, 3), basic(0xffe060), 2.18, 1.7, z);
      e.rotation.z = -Math.PI / 2;
    }
    bx(0.5, 0.75, 1, 3.75, 0.375, 21, 0x4a3a2a);
    bx(0.3, 0.4, 0.5, 3.72, 0.95, 21, 0xc8c0a8);
    const scr = mesh(new THREE.PlaneGeometry(0.38, 0.28), basic(0x2aff9a), 3.88, 0.97, 21);
    scr.rotation.y = Math.PI / 2;
    bx(0.2, 0.03, 0.45, 4.0, 0.77, 21, 0xb0a890);
    // interiores: chão, teto, luzes, portas
    for (const I of interiors) {
      flat(IW, ID, I.ox + IW / 2, I.oz + ID / 2, 0x2a2018, 0);
      mesh(new THREE.PlaneGeometry(IW, ID), ph(0x1a1612), I.ox + IW / 2, 2.7, I.oz + ID / 2).rotation.x =
        Math.PI / 2;
      bx(1, 2.1, 0.06, I.exit.x, 1.05, I.doorZ - 0.03, 0x6a3a1a);
      mesh(new THREE.SphereGeometry(0.04), basic(0xffd060), I.exit.x + 0.35, 1, I.doorZ - 0.08);
      for (const lv of rooms.filter((r) => r.area === I.i && (r.kind === "living" || r.kind === "kitchen"))) {
        const l = new THREE.PointLight(0xffb060, 0.8, 9);
        l.position.set(lv.cx, 2.3, lv.cz);
        level.add(l);
        mesh(new THREE.SphereGeometry(0.12), basic(0xffd8a0), lv.cx, 2.55, lv.cz);
      }
    }
    for (const r of rooms)
      if (r.area >= 0)
        flat(
          r.w * C,
          r.d * C,
          r.cx,
          r.cz,
          KCOL[r.kind][1],
          r.kind === "hall" ? (r.w > r.d ? 0.03 : 0.015) : 0.03,
        );
    for (const d of doors) bx(d.v ? C : 1, 0.6, d.v ? 1 : C, d.x, 2.4, d.z, 0xe8e0d0);
  }
  // ---------- presentes ----------
  const LOOT = [
    ["Meias de lã", 3, 8, 0.3],
    ["Saco de carvão", 1, 2, 4],
    ["Ursinho de pelúcia", 10, 20, 0.5],
    ["Globo de neve", 14, 28, 1],
    ["Caixa de bombons", 8, 16, 0.6],
    ["Robô de corda", 20, 35, 1],
    ["Patins", 18, 32, 2],
    ["Trem elétrico", 28, 48, 3],
    ["Boneca de porcelana", 24, 42, 1],
    ["Videogame", 45, 75, 2],
    ["Bicicleta infantil", 35, 60, 8],
    ["Kit de química", 16, 30, 1.5],
    ["Cavalinho de pau", 12, 24, 2.5],
    ["Relógio de bolso", 30, 55, 0.2],
  ];
  const COLORS = [0xc62034, 0x1f7a3a, 0x2952a3, 0x8a2be2, 0xe0e0e0, 0xd96a1a];
  function makeItem() {
    const l = pick(LOOT),
      it = { id: itemN++, name: l[0], value: Math.round(rnd(l[1], l[2])), weight: l[3], color: pick(COLORS) };
    const s = 0.18 + Math.min(0.3, l[3] * 0.035);
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s), ph(it.color));
    m.position.y = s * 0.4;
    g.add(m);
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(s * 1.04, s * 0.84, s * 0.16), ph(0xf2c14e, 0x2a1a00));
    r1.position.y = s * 0.4;
    g.add(r1);
    const r2 = r1.clone();
    r2.rotation.y = Math.PI / 2;
    g.add(r2);
    g.userData.item = it;
    it.g = g;
    items.set(it.id, it);
    return it;
  }
  function place(it, x, z, y, area) {
    it.g.position.set(x, y || 0, z);
    it.g.rotation.y = Math.random() * 6;
    it.area = area;
    level.add(it.g);
    presents.push(it);
  }
  function seedPresents(I, n) {
    const rs = rooms.filter((r) => r.area === I.i && r.kind !== "hall");
    const wsum = rs.reduce((s, r) => s + r.furn.length + 0.3, 0);
    for (let i = 0; i < n; i++) {
      let q = Math.random() * wsum,
        r = rs[0];
      for (const x of rs) {
        q -= x.furn.length + 0.3;
        if (q <= 0) {
          r = x;
          break;
        }
      }
      const tops = r.furn.filter((f) => f.top);
      if (tops.length && Math.random() < 0.3) {
        const f = pick(tops);
        place(makeItem(), (f.x + rnd(0.3, f.w - 0.3)) * C, (f.z + rnd(0.3, f.d - 0.3)) * C, f.top, I.i);
        continue;
      }
      const cand = [];
      for (let a = r.x; a < r.x + r.w; a++)
        for (let b = r.z; b < r.z + r.d; b++) {
          const c = a * H + b;
          if (T(a, b) !== 3 || !REACH[c]) continue;
          let nf = 0;
          for (let u = -1; u < 2; u++)
            for (let v = -1; v < 2; v++) {
              const t = T(a + u, b + v);
              if (t === 2 || t === 6 || t === 7) nf++;
            }
          if (nf) cand.push([a, b]);
        }
      const [a, b] = cand.length ? pick(cand) : [r.x + (r.w >> 1), r.z + (r.d >> 1)];
      place(makeItem(), (a + 0.5) * C + rnd(-0.1, 0.1), (b + 0.5) * C + rnd(-0.1, 0.1), 0, I.i);
    }
  }
  // ---------- inimigos ----------
  function mResident() {
    const g = new THREE.Group(),
      pj = ph(pick([0x4a6fa5, 0x8a4a6a, 0x4a8a6a])),
      skin = ph(0xe8b896);
    for (const s of [-0.1, 0.1]) mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 8), pj, s, 0.43, 0, g);
    mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.65, 10), pj, 0, 1.18, 0, g);
    for (const s of [-0.27, 0.27]) {
      const a = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.6, 8), pj, s, 1.2, 0.08, g);
      a.rotation.x = -0.5;
    }
    mesh(new THREE.SphereGeometry(0.12, 10, 8), skin, 0, 1.65, 0, g);
    const cap = mesh(new THREE.ConeGeometry(0.13, 0.35, 10), ph(0xe0e0e0), 0, 1.88, -0.03, g);
    cap.rotation.x = -0.3;
    for (const s of [-0.045, 0.045]) mesh(new THREE.SphereGeometry(0.018), basic(0x111111), s, 1.68, 0.11, g);
    mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45), ph(0xc9a070), 0.3, 1.0, 0.3, g).rotation.x = 1.2;
    return g;
  }
  function mDog() {
    const g = new THREE.Group(),
      fur = ph(pick([0x6a4426, 0x2a2420, 0xa08060]));
    bx(0.3, 0.32, 0.8, 0, 0.55, 0, fur, g);
    bx(0.25, 0.25, 0.28, 0, 0.8, 0.48, fur, g);
    bx(0.14, 0.12, 0.16, 0, 0.74, 0.66, 0x222222, g);
    for (const s of [-0.06, 0.06]) mesh(new THREE.SphereGeometry(0.025), basic(0xcfd8e0), s, 0.86, 0.62, g);
    for (const [x, z] of [
      [-0.1, 0.3],
      [0.1, 0.3],
      [-0.1, -0.3],
      [0.1, -0.3],
    ])
      mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42), fur, x, 0.21, z, g);
    for (const s of [-0.09, 0.09]) bx(0.06, 0.14, 0.04, s, 0.96, 0.42, fur, g);
    const t = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3), fur, 0, 0.7, -0.48, g);
    t.rotation.x = -0.8;
    g.userData.tail = t;
    return g;
  }
  const KIND = {
    res: { build: mResident, allow: { 3: 1 }, chase: 2.8, inv: 1.5, walk: 0.8, r: 0.22, dmg: 34 },
    dog: { build: mDog, allow: { 0: 1 }, chase: 4.3, walk: 1.2, r: 0.25, dmg: 40 },
  };
  function addMon(type, area, x, z) {
    const m = {
      id: ++monN,
      type,
      k: KIND[type],
      area,
      x,
      z,
      mode: "wander",
      tx: x,
      tz: z,
      tcell: -1,
      dist: new Int16Array(W * H),
      t: 0,
      wait: 0,
      cd: 0,
      snd: Math.random(),
      head: Math.random() * 6,
      turnT: 0,
    };
    m.g = m.k.build();
    m.g.position.set(x, 0, z);
    level.add(m.g);
    mons.push(m);
    return m;
  }
  function setTarget(m, x, z) {
    m.tx = x;
    m.tz = z;
    const c = cellOf(x, z);
    if (c !== m.tcell) {
      m.tcell = c;
      bfsInto(m.dist, c, m.k.allow);
    }
  }
  function stepToward(m, tx, tz, sp, dt) {
    const dx = tx - m.x,
      dz = tz - m.z,
      d = Math.hypot(dx, dz);
    if (d < 0.01) return 0;
    const s = Math.min(d, sp * dt);
    m.g.rotation.y = Math.atan2(dx, dz);
    return moveEnt(m, (dx / d) * s, (dz / d) * s, m.k.r, m.k.allow);
  }
  function goTarget(m, sp, dt) {
    const d = Math.hypot(m.tx - m.x, m.tz - m.z);
    let tx = m.tx,
      tz = m.tz;
    if (!(d < 2 && los(m.x, m.z, m.tx, m.tz))) {
      const mc = cellOf(m.x, m.z),
        cx = (mc / H) | 0,
        cz = mc % H,
        cd = m.dist[mc];
      if (cd < 0) return 0;
      for (const [a, b] of D4) {
        const n = (cx + a) * H + cz + b;
        if (m.k.allow[T(cx + a, cz + b)] && m.dist[n] >= 0 && m.dist[n] < cd) {
          tx = (cx + a) * C + C / 2;
          tz = (cz + b) * C + C / 2;
          break;
        }
      }
    }
    stepToward(m, tx, tz, sp, dt);
    return d;
  }
  function wander(m, dt) {
    m.turnT -= dt;
    if (m.turnT <= 0) {
      m.head = Math.random() * Math.PI * 2;
      m.turnT = rnd(1.5, 4);
    }
    const s = m.k.walk * dt,
      mv = moveEnt(m, Math.sin(m.head) * s, Math.cos(m.head) * s, m.k.r, m.k.allow);
    m.g.rotation.y = m.head;
    if (mv < s * 0.5) {
      m.head = Math.random() * Math.PI * 2;
      m.turnT = rnd(1, 3);
    }
  }
  // ---------- som ----------
  let AC = null,
    NB = null;
  function ac() {
    if (!AC) {
      try {
        AC = new (window.AudioContext || window.webkitAudioContext)();
        NB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
        const d = NB.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) {}
    }
    if (AC && AC.state === "suspended") AC.resume();
  }
  function out(node, pan) {
    if (AC.createStereoPanner) {
      const p = AC.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan || 0));
      node.connect(p);
      p.connect(AC.destination);
    } else node.connect(AC.destination);
  }
  function beep(f, d, type, v, pan, slide) {
    if (!AC) return;
    const t = AC.currentTime,
      o = AC.createOscillator(),
      g = AC.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    out(g, pan);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  function noise(d, v, pan, f) {
    if (!AC) return;
    const t = AC.currentTime,
      s = AC.createBufferSource(),
      bq = AC.createBiquadFilter(),
      g = AC.createGain();
    s.buffer = NB;
    bq.type = "bandpass";
    bq.frequency.value = f;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(bq);
    bq.connect(g);
    out(g, pan);
    s.start(t);
    s.stop(t + d);
  }
  function spatial(x, z, R) {
    const dx = x - P.x,
      dz = z - P.z,
      d = Math.hypot(dx, dz) || 1;
    const v = Math.max(0, 1 - d / R);
    return [v * v, (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / d];
  }
  function bark(v, p) {
    [0, 0.22].forEach((t) =>
      setTimeout(() => {
        noise(0.1, 0.5 * v, p, 650);
        beep(340, 0.12, "square", 0.12 * v, p, 0.55);
      }, t * 1000),
    );
  }
  // ---------- microfone ----------
  const MIC = {
    on: false,
    stream: null,
    an: null,
    buf: null,
    level: 0,
    raw: 0,
    dev: "",
    mode: "open",
    thr: 0.18,
    gain: 1.5,
    hear: true,
    ns: true,
    shout: 0,
    ptt: false,
  };
  try {
    const sv = JSON.parse(localStorage.getItem("elfos-mic") || "{}");
    for (const k of ["dev", "mode", "thr", "gain", "hear", "ns"]) if (k in sv) MIC[k] = sv[k];
  } catch (e) {}
  function saveMic() {
    try {
      localStorage.setItem(
        "elfos-mic",
        JSON.stringify({
          ns: MIC.ns,
          dev: MIC.dev,
          mode: MIC.mode,
          thr: MIC.thr,
          gain: MIC.gain,
          hear: MIC.hear,
        }),
      );
    } catch (e) {}
  }
  const micMsg = (t) => {
    $("micSt").textContent = t;
  };
  async function listDevs() {
    try {
      const ds = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput"),
        sel = $("micDev");
      sel.innerHTML = '<option value="">Padrão do sistema</option>';
      ds.forEach((d, i) => {
        if (!d.deviceId || d.deviceId === "default") return;
        const o = document.createElement("option");
        o.value = d.deviceId;
        o.textContent = d.label || "Microfone " + (i + 1);
        sel.appendChild(o);
      });
      sel.value = MIC.dev;
      if (sel.value !== MIC.dev) sel.value = "";
    } catch (e) {}
  }
  async function micStart() {
    ac();
    if (!AC || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      micMsg("Este navegador não deixa usar o microfone aqui.");
      return;
    }
    micMsg("pedindo permissão…");
    try {
      if (MIC.stream) MIC.stream.getTracks().forEach((t) => t.stop());
      const base = { echoCancellation: true, noiseSuppression: !!MIC.ns, autoGainControl: false };
      MIC.stream = await navigator.mediaDevices.getUserMedia({
        audio: MIC.dev ? Object.assign({ deviceId: { exact: MIC.dev } }, base) : base,
      });
      const src = AC.createMediaStreamSource(MIC.stream);
      voiceOut();
      src.connect(VOICE.delay);
      MIC.an = AC.createAnalyser();
      MIC.an.fftSize = 1024;
      MIC.buf = new Float32Array(MIC.an.fftSize);
      src.connect(MIC.an);
      MIC.on = true;
      micMsg("ligado");
      $("micOn").textContent = "Desligar microfone";
      $("mic").style.display = "";
      await listDevs();
    } catch (e) {
      MIC.on = false;
      micMsg(
        e && e.name === "NotAllowedError"
          ? "Permissão negada. Libere o microfone no navegador."
          : "Não deu pra abrir o microfone. Na página do Claude ele é bloqueado: use o arquivo .html.",
      );
    }
  }
  function micStop() {
    if (MIC.stream) MIC.stream.getTracks().forEach((t) => t.stop());
    MIC.stream = null;
    MIC.an = null;
    MIC.on = false;
    MIC.level = 0;
    micMsg("desligado");
    $("micOn").textContent = "Ativar microfone";
    $("mic").style.display = "none";
  }
  function micTick(dt) {
    voiceGate();
    let lvl = 0;
    if (MIC.on && MIC.an) {
      MIC.an.getFloatTimeDomainData(MIC.buf);
      let s = 0;
      for (let i = 0; i < MIC.buf.length; i++) s += MIC.buf[i] * MIC.buf[i];
      MIC.raw = Math.min(1, Math.sqrt(s / MIC.buf.length) * MIC.gain * 6);
      if ((MIC.mode === "open" || MIC.ptt) && MIC.raw > MIC.thr)
        lvl = Math.min(1, ((MIC.raw - MIC.thr) / (1 - MIC.thr)) * 1.8);
    } else MIC.raw = 0;
    MIC.level += (lvl - MIC.level) * Math.min(1, dt * (lvl > MIC.level ? 28 : 9));
    {
      const sh = lvl > 0 ? Math.max(0, Math.min(1, (MIC.raw - 0.6) / 0.3)) : 0;
      MIC.shout += (sh - MIC.shout) * Math.min(1, dt * (sh > MIC.shout ? 20 : 4));
    }
    if (G.opt) {
      $("micBar").style.width = MIC.raw * 100 + "%";
      $("micBar").style.background = MIC.level > 0.02 ? "#ffd76a" : "#7fe0b0";
    }
    if (MIC.on) $("micHud").style.width = MIC.level * 100 + "%";
  }
  function syncOpt() {
    $("micNs").checked = !!MIC.ns;
    $("voiceVol").value = Math.round(VOICE.vol * 100);
    $("micMode").value = MIC.mode;
    $("micThr").value = Math.round(MIC.thr * 100);
    $("micGain").value = Math.round(MIC.gain * 100);
    $("micHear").checked = MIC.hear;
    $("micMark").style.left = MIC.thr * 100 + "%";
  }
  function openOpt() {
    G.opt = true;
    for (const k in keys) keys[k] = false;
    unlock();
    syncOpt();
    if (MIC.on) listDevs();
    $("opt").classList.remove("hide");
  }
  function closeOpt() {
    G.opt = false;
    $("opt").classList.add("hide");
    if (G.state === "play" && !G.paused) lock();
  }
  $("micOn").onclick = () => (MIC.on ? micStop() : micStart());
  $("micDev").onchange = (e) => {
    MIC.dev = e.target.value;
    saveMic();
    if (MIC.on) micStart();
  };
  $("micMode").onchange = (e) => {
    MIC.mode = e.target.value;
    saveMic();
  };
  $("micThr").oninput = (e) => {
    MIC.thr = e.target.value / 100;
    $("micMark").style.left = e.target.value + "%";
    saveMic();
  };
  $("micGain").oninput = (e) => {
    MIC.gain = e.target.value / 100;
    saveMic();
  };
  $("voiceVol").oninput = (e) => {
    VOICE.vol = e.target.value / 100;
    try {
      localStorage.setItem("elfos-vozvol", VOICE.vol);
    } catch (x) {}
  };
  $("micNs").onchange = (e) => {
    MIC.ns = e.target.checked;
    saveMic();
    if (MIC.on) micStart();
  };
  $("micHear").onchange = (e) => {
    MIC.hear = e.target.checked;
    saveMic();
  };
  $("optClose").onclick = closeOpt;
  // ---------- modelo do jogador: elfo do Blockbench (grupos Cabeça, Nariz, Gorro, Torso, Braços e Pernas) ----------
  const ELF_DATA = /* ver assets/elf_data.json */ JSON_ELF_DATA;
  const ELF_TEX = /* ver assets/elf_texture.png */ "data:...";
  const ELF_CACHE = { geo: new Map(), mat: null };
  // costura nas bordas: puxa cada UV um pouquinho pra dentro da face (senão o filtro pega o texel transparente vizinho e aparece uma linha vazada)
  function insetUV(u) {
    const o = u.slice(),
      e = 0.35 / 128;
    for (let t = 0; t < o.length; t += 6) {
      const cu = (u[t] + u[t + 2] + u[t + 4]) / 3,
        cv = (u[t + 1] + u[t + 3] + u[t + 5]) / 3;
      for (let k = 0; k < 6; k += 2) {
        o[t + k] += Math.sign(cu - u[t + k]) * e;
        o[t + k + 1] += Math.sign(cv - u[t + k + 1]) * e;
      }
    }
    return o;
  }
  function makeElf() {
    const P = 0.035,
      D = ELF_DATA;
    if (!ELF_CACHE.mat) {
      const t = new THREE.TextureLoader().load(ELF_TEX);
      t.magFilter = t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      ELF_CACHE.mat = new THREE.MeshLambertMaterial({
        map: t,
        emissive: 0x303030,
        emissiveMap: t,
        alphaTest: 0.5,
      });
      ELF_CACHE.dot = new THREE.PlaneGeometry(1, 1);
      ELF_CACHE.dotM = new THREE.MeshBasicMaterial({ color: 0x0d0a12 });
      const lg = new THREE.BoxGeometry(1, 1, 1);
      lg.translate(0, -0.5, 0);
      ELF_CACHE.lid = lg;
      /* pálpebra: casca na frente, em cima e dos lados da lente */ ELF_CACHE.lidM =
        new THREE.MeshLambertMaterial({ color: 0x3a1c10, emissive: 0x1a0c06 });
    }
    const fill = (key, par) =>
      D.g[key].forEach((pt, i) => {
        const gk = key + i;
        let g = ELF_CACHE.geo.get(gk);
        if (!g) {
          g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(pt.p, 3));
          g.setAttribute("uv", new THREE.Float32BufferAttribute(insetUV(pt.u), 2));
          g.computeVertexNormals();
          ELF_CACHE.geo.set(gk, g);
        }
        par.add(new THREE.Mesh(g, ELF_CACHE.mat));
      });
    const grp = (par, key, rel) => {
      const g = new THREE.Group();
      const p = D.piv[key],
        r = rel ? D.piv[rel] : [0, 0, 0];
      g.position.set(p[0] - r[0], p[1] - r[1], p[2] - r[2]);
      par.add(g);
      return g;
    };
    const root = new THREE.Group(),
      body = new THREE.Group();
    root.add(body);
    const torso = grp(body, "torso");
    fill("torso", torso);
    const legs = [grp(body, "legR"), grp(body, "legL")];
    fill("legR", legs[0]);
    fill("legL", legs[1]);
    const arms = [];
    for (const [k, sd] of [
      ["armR", -1],
      ["armL", 1],
    ]) {
      const a = grp(torso, k, "torso");
      fill(k, a);
      arms.push([a, sd]);
    }
    const head = grp(body, "head");
    fill("head", head);
    const hat = grp(head, "hat", "head");
    fill("hat", hat);
    const nose = grp(head, "nose", "head");
    fill("nose", nose);
    const eye = new THREE.Object3D();
    eye.position.set(...D.eye);
    head.add(eye);
    // olhos: um ponto preto (com brilhinho) em cada lente
    const TX = D.texel,
      pupils = D.eyes.map((c) => {
        const g = new THREE.Group();
        g.position.set(c[0], c[1], c[2] + 0.0012);
        head.add(g);
        const dot = new THREE.Mesh(ELF_CACHE.dot, ELF_CACHE.dotM);
        dot.scale.setScalar(TX);
        g.add(dot);
        const lid = new THREE.Mesh(ELF_CACHE.lid, ELF_CACHE.lidM);
        lid.position.set(c[0], c[1] + TX * 2 + 0.002, c[2] - 0.0375);
        lid.scale.set(TX * 4 + 0.005, 0.0001, 0.081);
        head.add(lid);
        return { g, dot, lid, c, ox: 0, oy: 0 };
      });
    const hold = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.14, 0.17),
      new THREE.MeshLambertMaterial({ color: 0xc62034, emissive: 0x301010 }),
    );
    hold.add(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.15, 0.04),
        new THREE.MeshLambertMaterial({ color: 0xf2c14e, emissive: 0x302000 }),
      ),
    );
    hold.position.set(0, 0.33 - D.piv.torso[1], 0.31);
    hold.visible = false;
    torso.add(hold);
    return {
      root,
      body,
      torso,
      head,
      hat,
      nose,
      legs,
      arms,
      hold,
      holdM: hold.material,
      eye,
      pupils,
      P,
      ph: 0,
      pick: -9,
      hx: 0,
      hv: 0,
      hz: 0,
      hzv: 0,
      ps: 1,
      blinkT: 2 + Math.random() * 3,
      blink: 0,
      sx: 0,
      sy: 0,
      sT: 0,
      sniff: -9,
      look: null,
    };
  }
  // ---------- olhos: pra onde o elfo olha e o tamanho da pupila ----------
  const _v = new THREE.Vector3(),
    _w = new THREE.Vector3(),
    _hf = new THREE.Vector3();
  function eyeBrain(E, me, dt, now, m) {
    // me: {x,z,where,id,dead}; m: modificadores {hurt,dance,run,shout,tired,dark,talk}
    E.head.updateMatrixWorld(true);
    E.head.getWorldPosition(_w);
    _hf.set(0, 0, 1).transformDirection(E.head.matrixWorld);
    const front = (x, z) => {
      const dx = x - _w.x,
        dz = z - _w.z,
        d = Math.hypot(dx, dz) || 1;
      return (dx * _hf.x + dz * _hf.z) / d;
    };
    let tgt = null,
      size = 1,
      shake = 0,
      mood = "";
    if (!me.dead) {
      // 1) ameaça: monstro perto -> pupila encolhe e treme
      let best = 12;
      for (const mo of mons) {
        if (mo.area !== me.where) continue;
        const d = Math.hypot(mo.x - me.x, mo.z - me.z);
        if (d < best && (mo.mode === "chase" || front(mo.x, mo.z) > -0.2) && los(me.x, me.z, mo.x, mo.z)) {
          best = d;
          tgt = [mo.x, mo.type === "dog" ? 0.6 : 1.5, mo.z];
          size = mo.mode === "chase" ? 0.42 : 0.6;
          shake = mo.mode === "chase" ? 0.35 : 0.15;
          mood = "medo";
        }
      }
      // 2) interesse: presente pertinho na frente -> pupila cresce
      if (!tgt) {
        let bd = 3.5;
        for (const p of presents) {
          if (p.area !== me.where) continue;
          const q = p.g.position,
            d = Math.hypot(q.x - me.x, q.z - me.z);
          if (d < bd && front(q.x, q.z) > 0.25 && los(me.x, me.z, q.x, q.z)) {
            bd = d;
            tgt = [q.x, q.y + 0.12, q.z];
            size = me.local && P.reveal && P.reveal.it === p && now < P.reveal.until ? 1.75 : 1.45;
            mood = "cobiça";
          }
        }
      }
      // 3) colegas: olha quem está falando, dançando ou bem perto
      if (!tgt) {
        let bs = 0;
        const peers = [],
          tnow = performance.now() / 1000,
          myAct = me.local ? P.lastAct || 0 : (remotes.get(me.id) || {}).lastAct || 0;
        if (!me.local && !P.dead)
          peers.push({ x: P.x, z: P.z, w: P.where, v: MIC.level, e: P.emote, a: P.lastAct || 0 });
        for (const r of remotes.values())
          if (r.st && r.id !== me.id && !r.st.d)
            peers.push({ x: r.x, z: r.z, w: r.st.w, v: r.st.v || 0, e: r.st.e, a: r.lastAct || 0 });
        for (let i = peers.length - 1; i >= 0; i--)
          if (tnow - Math.max(peers[i].a, myAct) > 30) peers.splice(i, 1); // 30 s ninguém se mexendo: perde o interesse
        for (const o of peers) {
          if (o.w !== me.where) continue;
          const d = Math.hypot(o.x - me.x, o.z - me.z);
          if (d > 7 || d < 0.3) continue;
          const sc = (o.v > 0.05 ? 3 : 0) + (o.e ? 2 : 0) + (1 - d / 7) * (front(o.x, o.z) > 0 ? 1 : 0.2);
          if (sc > bs && sc > 0.5 && los(me.x, me.z, o.x, o.z)) {
            bs = sc;
            tgt = [o.x, 0.85, o.z];
            size = o.e ? 1.3 : 1.05;
            mood = "colega";
          }
        }
      }
    }
    // modificadores
    if (m.dark) size *= 1.25;
    if (m.run) size *= 0.85;
    if (m.shout) size *= 1.4;
    if (m.dance) size *= 1.25;
    if (m.hurt) ((size = 0.38), (shake = 0.5));
    if (me.dead) size = 0.35;
    E.ps += (size - E.ps) * Math.min(1, dt * 8);
    // olhadelas aleatórias quando não tem alvo
    E.sT -= dt;
    if (E.sT <= 0) {
      E.sT = rnd(0.8, 2.6);
      const wide = m.idle ? 0.9 : 0.35;
      E.sx = rnd(-wide, wide);
      E.sy = rnd(-0.35, 0.3);
    }
    // piscar
    E.blinkT -= dt;
    if (E.blinkT <= 0) {
      E.blink = 0.13;
      E.blinkT = mood === "medo" ? rnd(0.6, 1.6) : rnd(2.5, 6);
    }
    E.blink = Math.max(0, E.blink - dt);
    const bt = E.blink > 0 ? 1 - Math.abs(E.blink - 0.065) / 0.065 : 0;
    const lidRows = me.dead
      ? 4
      : Math.max(bt * 4, m.tired ? 2 : m.dance ? 1 : mood === "medo" ? 0 : m.idle ? 1 : 0);

    const TX = ELF_DATA.texel,
      sz = Math.max(0.5, Math.min(2, Math.round(E.ps * 2) / 2)),
      step = sz < 1 ? 0.5 : 1,
      maxC = 2 - sz / 2;
    for (const pu of E.pupils) {
      let ox = E.sx,
        oy = E.sy;
      if (tgt) {
        _v.set(...tgt);
        E.head.worldToLocal(_v);
        const dx = _v.x - pu.c[0],
          dy = _v.y - pu.c[1],
          dz = _v.z - pu.c[2];
        if (dz < 0.05) {
          ox = Math.sign(dx) || 1;
          oy = 0;
        } else {
          ox = Math.max(-1, Math.min(1, (dx / dz) * 1.8));
          oy = Math.max(-1, Math.min(1, (dy / dz) * 1.8));
        }
      }
      const f = Math.min(1, dt * (tgt ? 16 : 9));
      pu.ox += (ox - pu.ox) * f;
      pu.oy += (oy - pu.oy) * f;
      const jx = shake ? (Math.random() - 0.5) * shake * 1.2 : 0,
        jy = shake ? (Math.random() - 0.5) * shake * 1.2 : 0;
      const snap = (v) => Math.round((v + maxC) / step) * step - maxC,
        out = Math.sign(pu.c[0]);
      let cx = snap(Math.max(-maxC, Math.min(maxC, (pu.ox + jx * 0.5) * maxC * 1.2))),
        cy = snap(Math.max(-maxC, Math.min(maxC, (pu.oy + jy * 0.5) * maxC * 1.2)));
      if (cx * out < -0.5) cx = -0.5 * out; // não esconde atrás do nariz
      // pálpebra nunca cobre a pupila: a pupila desce e, se faltar espaço, achata
      const rows = me.dead ? 4 : Math.min(3, Math.round(lidRows)),
        avail = 4 - rows,
        szY = Math.min(sz, avail);
      cy = Math.max(-2 + szY / 2, Math.min(2 - rows - szY / 2, cy));
      pu.g.position.set(pu.c[0] + cx * TX, pu.c[1] + cy * TX, pu.c[2] + 0.0012);
      pu.dot.scale.set(TX * sz, TX * Math.max(0.0001, szY), 1);
      pu.dot.visible = avail > 0;
      pu.lid.scale.y = rows ? TX * rows : 0.0001;
      pu.lid.visible = rows > 0;
    }
    E.look = mood;
  }
  function copyEyes(src, dst) {
    dst.ps = src.ps;
    src.pupils.forEach((p, i) => {
      const q = dst.pupils[i];
      q.g.position.copy(p.g.position);
      q.dot.scale.copy(p.dot.scale);
      q.dot.visible = p.dot.visible;
      q.lid.scale.copy(p.lid.scale);
      q.lid.visible = p.lid.visible;
    });
  }
  const ELF = makeElf();
  ELF.head.visible = false;
  const dollScene = new THREE.Scene(),
    DOLL = makeElf();
  dollScene.add(DOLL.root);
  DOLL.root.rotation.y = 0.4;
  dollScene.add(new THREE.AmbientLight(0xffffff, 0.55));
  {
    const l = new THREE.DirectionalLight(0xfff4e0, 0.75);
    l.position.set(1.5, 2.5, 3);
    dollScene.add(l);
  }
  const dcam = new THREE.PerspectiveCamera(30, 0.75, 0.1, 20);
  dcam.position.set(0, 0.72, 3.3);
  dcam.lookAt(0, 0.68, 0);
  const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const sm = (o, k, v, f) => {
    o[k] += (v - o[k]) * f;
  };
  // ---------- active ragdoll: articulações com mola + desmoronar ----------
  const _q = new THREE.Quaternion(),
    _ax = new THREE.Vector3(),
    _eu = new THREE.Euler(0, 0, 0, "XYZ"),
    _qa = new THREE.Quaternion();
  function J(E, k) {
    return (E.j || (E.j = {}))[k] || (E.j[k] = { a: 0, v: 0 });
  }
  function spr(E, k, t, K, Cd, dt) {
    const j = J(E, k);
    j.v += ((t - j.a) * K - j.v * Cd) * dt;
    j.a += j.v * dt;
    return j.a;
  }
  function startRag(E, dx, dz, dur, now, force) {
    const d = Math.hypot(dx, dz) || 1;
    E.rag = {
      t0: now,
      dur,
      dx: dx / d,
      dz: dz / d,
      a: E.rag ? E.rag.a : 0,
      av: (force || 1) * (3 + Math.random() * 1.5),
    };
    for (const k of ["a0", "a1", "z0", "z1", "l0", "l1"])
      J(E, k).v += (Math.random() - 0.5) * 16 * (force || 1);
    for (const k of ["hp", "hr"]) J(E, k).v += (Math.random() - 0.5) * 5 * (force || 1);
  }
  function animElf(E, dt, now, s) {
    const P = E.P;
    dt = Math.min(dt, 0.04);
    const f = Math.min(1, dt * 12);
    // inércia da raiz (no espaço do próprio elfo)
    let fwd = 0,
      side = 0,
      yr = 0;
    if (s.inert) {
      ({ fwd, side, yr } = s.inert);
    } else {
      const rp = E.root.position,
        ry = E.root.rotation.y;
      if (!E.pp) {
        E.pp = rp.clone();
        E.vx = E.vz = E.ax = E.az = 0;
        E.pry = ry;
      }
      const id = 1 / Math.max(dt, 1e-3),
        vx = (rp.x - E.pp.x) * id,
        vz = (rp.z - E.pp.z) * id;
      E.pp.copy(rp);
      let ax = (vx - E.vx) * id,
        az = (vz - E.vz) * id;
      E.vx = vx;
      E.vz = vz;
      if (Math.hypot(vx, vz) > 12) ax = az = 0;
      E.ax += (ax - E.ax) * Math.min(1, dt * 10);
      E.az += (az - E.az) * Math.min(1, dt * 10);
      fwd = E.ax * Math.sin(ry) + E.az * Math.cos(ry);
      side = E.ax * Math.cos(ry) - E.az * Math.sin(ry);
      yr = wrapA(ry - E.pry) / Math.max(dt, 1e-3);
      E.pry = ry;
      const cl = (v) => Math.max(-40, Math.min(40, v));
      fwd = cl(fwd);
      side = cl(side);
      yr = Math.max(-12, Math.min(12, yr));
    }
    E.inert = { fwd, side, yr };
    // ragdoll
    let R = s.limp != null ? null : E.rag,
      limp = s.limp || 0;
    if (R) {
      const tIn = now - R.t0;
      if (tIn < R.dur) {
        R.av += Math.sin(Math.min(R.a + 0.25, 1.57)) * 16 * dt;
        R.a += R.av * dt;
        if (R.a > 1.48) {
          R.a = 1.48;
          R.av *= -0.28;
          if (Math.abs(R.av) < 0.4) R.av = 0;
        }
        limp = 1;
      } else {
        R.av += ((0 - R.a) * 38 - R.av * 8) * dt;
        R.a += R.av * dt;
        limp = Math.min(1, R.a / 0.8);
        if (R.a < 0.04 && Math.abs(R.av) < 0.5) {
          E.rag = R = null;
          limp = 0;
        }
      }
    }
    const amp = limp > 0.5 ? 0 : s.run ? 1 : s.walk ? 0.65 : s.crouch && s.moving ? 0.45 : 0;
    E.ph += dt * (s.run ? 13 : s.walk ? 8.5 : 6) * (amp ? 1 : 0);
    const gp = s.gph != null && amp ? s.gph * 2 * Math.PI : null,
      sw = (gp != null ? Math.cos(gp) : Math.sin(E.ph)) * amp,
      bounce = Math.abs(gp != null ? Math.sin(gp) : Math.sin(E.ph)) * amp;
    E.cr = (E.cr || 0) + ((s.crouch && !limp ? 1 : 0) - (E.cr || 0)) * Math.min(1, dt * 6);
    const cr = E.cr,
      CA = 1.15;
    E.pn =
      (E.pn || 0) +
      ((s.panic || 0) * (limp ? 0 : 1) - (E.pn || 0)) * Math.min(1, dt * (s.panic > (E.pn || 0) ? 8 : 2));
    const pn = E.pn,
      flee = s.run ? pn : 0,
      nerv = s.run ? 0 : pn; // pânico cartunesco   // engatinhar: tronco deitado, mãos e joelhos no chão
    const em = s.moving || limp ? null : s.emote,
      et = now - (s.emoteT || 0);
    const lk = limp * (s.moving ? 0.15 : 0.45),
      Kl = lerp(260, 14, lk),
      Cl = lerp(30, 2.5, lk),
      Ka = lerp(120, 12, lk),
      Ca = lerp(20, 2.2, lk), // caído tentando andar: membros com força pra se mexer
      Kb = lerp(150, 30, limp),
      Cb = lerp(24, 5, limp);
    // pernas
    let l0 = sw * (s.run ? 1.15 : 0.85),
      l1 = -sw * (s.run ? 1.15 : 0.85);
    if (cr) {
      l0 = lerp(l0, -(CA - 0.55), cr);
      l1 = lerp(l1, -(CA - 0.55), cr);
    }
    if (em === "dance") {
      const k = Math.sin(et * 8);
      l0 = Math.max(0, k) * -1.0;
      l1 = Math.max(0, -k) * -1.0;
    }
    if (s.air) {
      l0 = -0.85;
      l1 = 0.45;
    }
    let lz0 = 0,
      lz1 = 0;
    if (limp) {
      const o = Math.sin(now * 3.1),
        q = Math.sin(now * 2.3 + 1); // caído: pernas abrindo e fechando (devagar, bem visível)
      l0 = lerp(l0, -0.35 + q * 0.55 + (s.moving ? Math.sin(now * 7) * 0.6 : 0), limp);
      l1 = lerp(l1, -0.35 - q * 0.55 - (s.moving ? Math.sin(now * 7) * 0.6 : 0), limp);
      lz0 = -(0.3 + o * 0.35) * limp;
      lz1 = (0.3 + o * 0.35) * limp;
    }
    E.legs[0].rotation.set(spr(E, "l0", l0, Kl, Cl, dt), 0, spr(E, "lz0", lz0, Kl, Cl, dt));
    E.legs[1].rotation.set(spr(E, "l1", l1, Kl, Cl, dt), 0, spr(E, "lz1", lz1, Kl, Cl, dt));
    // braços: com peso — atrasam quando você arranca, para ou vira
    const inA = Math.max(-0.7, Math.min(0.7, fwd * 0.02)),
      inZ = Math.max(-0.5, Math.min(0.5, -side * 0.015 - yr * 0.04));
    E.arms.forEach(([a, sd], i) => {
      let x, z;
      if (em === "dance") {
        x = -2.5 + Math.sin(et * 8 + i * Math.PI) * 0.9;
        z = sd * (0.35 + 0.25 * Math.sin(et * 4 + i));
      } else if (em === "point" && i === 0) {
        x = -1.6 + Math.sin(et * 3) * 0.04;
        z = sd * 0.05;
      } else if (s.carry) {
        x = -1.05 + Math.sin(now * 2) * 0.03 + (amp ? Math.sin(E.ph * 2) * 0.08 : 0);
        z = -sd * 0.12;
      } else if (s.run) {
        x = (i ? -sw : sw) * 1.35 - 0.05;
        z = sd * (0.35 + 0.2 * Math.sin(E.ph * 2 + i));
      } else {
        x = (i ? -sw : sw) * 1.05 - 0.05;
        z = sd * (0.04 + 0.03 * Math.sin(now * 1.3 + sd));
      }
      if (flee && !s.carry) {
        x = lerp(x, -2.7 + Math.sin(now * 17 + i * Math.PI) * 1.0, flee);
        z = lerp(z, sd * (0.55 + Math.sin(now * 13 + i * 2) * 0.35), flee);
      } // fugindo: braços balançando por cima da cabeça
      if (nerv && !s.carry && !cr) {
        x = lerp(x, -1.25 + Math.sin(now * 31 + i) * 0.06, nerv);
        z = lerp(z, -sd * 0.18 + Math.sin(now * 27 + i * 3) * 0.05, nerv);
      } // nervoso: mãos juntas no peito, tremendo
      if (s.air && !s.carry) {
        x = -2.3 + Math.sin(now * 9 + i) * 0.2;
        z = sd * 0.5;
      }
      if (cr && !s.carry) {
        x = lerp(x, -(CA + 0.15), cr);
        z = lerp(z, sd * 0.12, cr);
      }
      if (limp && s.moving) {
        x = -2.75 + Math.sin(now * 6 + i * Math.PI) * 0.75;
        z = sd * (0.35 + Math.sin(now * 6 + i * Math.PI) * 0.25);
      } // se arrastando: braços puxando o chão
      else if (limp) {
        const o = Math.sin(now * 3.4 + i * 0.6);
        x = lerp(x, -1.5 + Math.sin(now * 2.6 + i * 2) * 0.7, limp);
        z = lerp(z, sd * (1.05 + o * 0.8), limp);
      } // caído: braços abrindo e fechando
      a.rotation.set(spr(E, "a" + i, x + inA, Ka, Ca, dt), 0, spr(E, "z" + i, z + inZ * sd, Ka, Ca, dt));
    });
    E.hold.visible = !!s.carry;
    if (s.carry) E.holdM.color.setHex(s.carry);
    // nariz: cada sílaba sorteia se estica mais na horizontal ou na vertical
    {
      const v = s.voice || 0,
        sh = s.shout || 0,
        sn = Math.max(0, 1 - (now - E.sniff) / 0.7),
        tw = sn * Math.sin(now * 38) * 0.13,
        br = s.tired ? Math.sin(now * 11) * 0.07 : 0;
      const prev = E.nv || 0;
      E.nv = prev + (v * 0.55 - prev) * Math.min(1, dt * (v > prev ? 30 : 12));
      if ((v > 0.08 && !E.syl) || (E.syl && now > E.sylT)) {
        E.syl = true;
        E.sylT = now + rnd(0.09, 0.22);
        E.aspT = rnd(-0.38, 0.38);
      }
      if (v < 0.04) E.syl = false;
      E.asp = (E.asp || 0) + ((E.syl ? E.aspT : 0) - (E.asp || 0)) * Math.min(1, dt * 18);
      const ns = 1 + E.nv * 0.55 + sh * 0.18 + tw,
        k = E.asp * Math.min(1, E.nv * 2.2);
      E.nose.scale.set((ns + br) * (1 + k), ns * (1 - k * 0.8), ns);
      E.nose.rotation.z = sn * Math.sin(now * 24) * 0.08;
    }
    // corpo
    const pk = Math.max(0, 1 - (now - E.pick) / 0.45),
      pickLean = Math.sin(Math.PI * pk) * 0.75;
    let lean =
        (s.run ? 0.1 : 0) + flee * 0.22 + nerv * 0.12 + CA * cr + pickLean - (s.carry && amp ? 0.06 : 0),
      roll = Math.sin(E.ph) * amp * (s.run ? 0.05 : 0.07) * (s.carry ? 1.5 : 1),
      by =
        bounce * (s.run ? 2.4 : 1.7) * (1 - cr * 0.7) * (1 + flee * 0.9) +
        (amp ? 0 : Math.sin(now * 2) * 0.12);
    if (em === "dance") {
      by = Math.abs(Math.sin(et * 8)) * 2.6;
      roll = Math.sin(et * 4) * 0.24;
      lean = Math.sin(et * 8) * 0.08;
    }
    if (em === "point") lean = 0.12;
    const hurt = now - s.hurtT < 0.45;
    if (hurt && !limp) roll += Math.sin(now * 45) * 0.2;
    lean += Math.max(-0.18, Math.min(0.18, -fwd * 0.004));
    roll += Math.max(-0.12, Math.min(0.12, side * 0.003 + yr * 0.01));
    const bp = spr(E, "bp", lean * (1 - limp), Kb, Cb, dt),
      br2 = spr(E, "br", roll * (1 - limp), Kb, Cb, dt);
    _qa.setFromEuler(_eu.set(bp, 0, br2));
    if (R && R.a > 0.001) {
      const ry = E.root.rotation.y,
        lx = R.dx * Math.cos(ry) - R.dz * Math.sin(ry),
        lz = R.dx * Math.sin(ry) + R.dz * Math.cos(ry);
      _q.setFromAxisAngle(_ax.set(lz, 0, -lx).normalize(), R.a);
      E.body.quaternion.copy(_q).multiply(_qa);
    } else E.body.quaternion.copy(_qa);
    E.bpy = (E.bpy || 0) + ((by * (1 - limp) - limp * 0.6) * P - (E.bpy || 0)) * Math.min(1, f * 1.4);
    E.body.position.set(0, E.bpy + (R ? Math.sin(R.a) * 0.2 : 0) + 0.11 * cr, -0.36 * cr);
    const sq = hurt ? 0.88 : 1 + Math.cos(E.ph * 2) * amp * 0.045;
    E.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    // cabeça: segue a câmera + balanço com mola (bobblehead)
    const hp0 = spr(
      E,
      "hp",
      (em === "dance" ? Math.sin(et * 8) * 0.18 : 0) +
        Math.max(-0.15, Math.min(0.15, fwd * 0.003)) +
        (limp ? Math.sin(now * 4) * 0.3 : 0),
      lerp(110, 15, limp),
      lerp(20, 2.5, limp),
      dt,
    );
    const hr0 = spr(
      E,
      "hr",
      -roll * 0.5 + Math.sin(now * 0.9) * 0.015,
      lerp(110, 15, limp),
      lerp(20, 2.5, limp),
      dt,
    );
    E.head.rotation.y =
      s.headYaw * (1 - limp) +
      flee *
        (Math.max(0, Math.sin(now * 2.3)) ** 3 * 1.1 * (Math.sin(now * 0.7) > 0 ? 1 : -1) +
          Math.sin(now * 23) * 0.05) +
      nerv * Math.sin(now * 29) * 0.04;
    E.head.rotation.x = s.headPitch * (1 - limp) - CA * 0.85 * cr + Math.max(-0.7, Math.min(0.7, hp0));
    E.head.rotation.z = Math.max(-0.6, Math.min(0.6, hr0));
    // gorro mole
    const tX =
      -amp * (s.run ? 0.5 : 0.22) - lean * 0.4 + (em === "dance" ? Math.sin(et * 8) * 0.3 : 0) - limp * 0.4;
    E.hv += ((tX - E.hx) * 55 - E.hv * 5) * dt - Math.sin(E.ph * 2) * amp * dt * 22 - fwd * dt * 0.6;
    E.hx = Math.max(-1.1, Math.min(0.8, E.hx + E.hv * dt));
    E.hat.rotation.x = 0;
    E.hzv += ((-roll * 1.4 - E.hz) * 45 - E.hzv * 4) * dt + yr * dt * 1.2;
    E.hz = Math.max(-0.8, Math.min(0.8, E.hz + E.hzv * dt));
    E.hat.rotation.z = 0;
  }
  // ---------- collider principal (gameplay): um cone, mais estreito embaixo ----------
  // É a ÚNICA coisa do corpo que bloqueia o movimento. O corpo visual pode atravessar um pouco as coisas.
  const CONE = { h: 0.95, r0: 0.14, r1: 0.26, pp: 0.44 }; // altura, raio na base, raio no topo, distância mínima entre dois cones
  const coneR = (y) => CONE.r0 + (CONE.r1 - CONE.r0) * Math.max(0, Math.min(1, y / CONE.h));
  // devolve a maior penetração do cone na grade (com a normal pra fora), ou null
  function conePen(x, z, yb) {
    let best = null;
    const a0 = Math.floor((x - CONE.r1) / C),
      a1 = Math.floor((x + CONE.r1) / C),
      b0 = Math.floor((z - CONE.r1) / C),
      b1 = Math.floor((z + CONE.r1) / C);
    for (let a = a0; a <= a1; a++)
      for (let b = b0; b <= b1; b++) {
        const top = cellTop(a, b);
        if (top < 0 || top <= yb + 0.02) continue;
        const r = coneR(Math.min(top - yb, CONE.h)),
          cx = Math.max(a * C, Math.min(x, (a + 1) * C)),
          cz = Math.max(b * C, Math.min(z, (b + 1) * C)),
          dx = x - cx,
          dz = z - cz,
          d = Math.hypot(dx, dz);
        if (d >= r) continue;
        let nx, nz, pen;
        if (d > 1e-6) {
          nx = dx / d;
          nz = dz / d;
          pen = r - d;
        } else {
          // centro dentro da célula: sai pelo lado mais perto
          const o = [
            [x - a * C, -1, 0],
            [(a + 1) * C - x, 1, 0],
            [z - b * C, 0, -1],
            [(b + 1) * C - z, 0, 1],
          ].sort((p, q) => p[0] - q[0])[0];
          nx = o[1];
          nz = o[2];
          pen = o[0] + r;
        }
        if (!best || pen > best.pen) best = { nx, nz, pen };
      }
    return best;
  }
  function coneFree(x, z, yb) {
    return !conePen(x, z, yb || 0);
  }
  // move o cone em passos pequenos, desliza nas paredes; devolve a normal do maior bloqueio (pra medir trombada)
  function coneMove(e, dx, dz, yb) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.06));
    let hit = null;
    for (let i = 0; i < n; i++) {
      e.x += dx / n;
      e.z += dz / n;
      for (let it = 0; it < 4; it++) {
        const p = conePen(e.x, e.z, yb);
        if (!p) break;
        e.x += p.nx * (p.pen + 1e-4);
        e.z += p.nz * (p.pen + 1e-4);
        if (!hit || p.pen > hit.pen) hit = { nx: p.nx, nz: p.nz, pen: p.pen };
      }
    }
    return hit;
  }
  function coneFreeNear(x, z) {
    for (let k = 0; k < 60; k++) {
      const a = k * 2.4,
        d = k * 0.05,
        px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d;
      if (coneFree(px, pz)) return [px, pz];
    }
    return [x, z];
  }
  // ---------- corpo físico: rig de partículas (PBD) dirigido pela pose animada ----------
  // A animação diz o que o elfo QUER fazer (pose-alvo); a simulação decide onde o corpo realmente fica.
  // Cada elfo na tela tem um rig: o seu é a autoridade (decide quedas); o dos outros é cosmético (só reage ao toque).
  // Estados lógicos, separados da física: normal · instavel · caindo · ragdoll · recuperando
  const RIGDEF = [
    // nome, osso, ponto no osso, raio, massa (kg), classe (0 tronco, 1 cabeça, 2 mão, 3 pé)
    ["quadrilD", "legR", [0, 0, 0], 0.09, 2, 0],
    ["quadrilE", "legL", [0, 0, 0], 0.09, 2, 0],
    ["ombroD", "armR", [0, 0, 0], 0.09, 1.5, 0],
    ["ombroE", "armL", [0, 0, 0], 0.09, 1.5, 0],
    ["barriga", "torso", [0, 0.1, 0.08], 0.13, 3, 0],
    ["pescoço", "torso", [0, 0.28, 0], 0.1, 1.5, 0],
    ["cabeça", "head", [0, 0.21, -0.02], 0.31, 2, 1],
    ["mãoD", "armR", [-0.05, -0.27, 0], 0.07, 0.6, 2],
    ["mãoE", "armL", [0.05, -0.27, 0], 0.07, 0.6, 2],
    ["péD", "legR", [0, -0.15, 0.03], 0.07, 1, 3],
    ["péE", "legL", [0, -0.15, 0.03], 0.07, 1, 3],
  ];
  // músculos (1/s) por classe [tronco, cabeça, mão, pé]: w puxa pra pose no mundo, l é o tônus das juntas (pose relativa ao tronco).
  // Cabeça e mãos ficam moles de propósito: é isso que deixa elas baterem, escorregarem e voltarem com graça.
  const DRIVE = {
    normal: { w: [32, 20, 22, 30], l: [0, 0, 0, 0] },
    instavel: { w: [9, 0, 0, 22], l: [0, 12, 8, 6] },
    caindo: { w: [0, 0, 0, 0], l: [0, 7, 12, 10] },
    ragdoll: { w: [0, 0, 0, 0], l: [0, 3.5, 12, 10] },
    recuperando: { w: [32, 13, 9, 30], l: [0, 8, 6, 6] },
  };
  const DAMP = { normal: [14, 13, 11, 14], instavel: [6, 7, 6, 8], recuperando: [8, 8, 7, 8] }; // amortecimento relativo ao alvo (1/s)
  // esbarrar depende só da velocidade: abaixo de LEVE é só visual; até QUEDA desequilibra proporcionalmente; acima disso cai
  const RIGLIM = { leve: 1.5, queda: 3.5, quedaCorpo: 4 };
  const RAGST = { caindo: 1, ragdoll: 1, recuperando: 1 };
  const _ra = new THREE.Vector3(),
    _rb = new THREE.Vector3(),
    _rc = new THREE.Vector3(),
    _rd = new THREE.Vector3(),
    _re = new THREE.Vector3(),
    _rq = new THREE.Quaternion(),
    _rq2 = new THREE.Quaternion(),
    _rm = new THREE.Matrix4(),
    _rm2 = new THREE.Matrix4(),
    _rm3 = new THREE.Matrix4(),
    _rone = new THREE.Vector3(1, 1, 1),
    _rY = new THREE.Vector3(0, 1, 0),
    _reu = new THREE.Euler(),
    _rZero = new THREE.Vector3();
  const RIG_SH = (function () {
    const D = ELF_DATA.piv,
      ps = RIGDEF.map(([n, g, o]) => {
        const pv = D[g];
        return new THREE.Vector3(pv[0] + o[0], pv[1] + o[1], pv[2] + o[2]);
      });
    const cons = [],
      C2 = (a, b, k) => cons.push([a, b, ps[a].distanceTo(ps[b]), k]);
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) C2(i, j, 1); // tronco: 6 pontos rígidos (não planares)
    C2(6, 5, 1);
    C2(6, 2, 0.25);
    C2(6, 3, 0.25); // pescoço: comprimento fixo, dobra mole
    C2(7, 2, 1);
    C2(8, 3, 1);
    C2(9, 0, 0.35);
    C2(10, 1, 0.35); // braços e pernas: um segmento cada (como o modelo)
    const dir = (a, b) => new THREE.Vector3().subVectors(ps[b], ps[a]).normalize();
    return { rest: ps, cons, rl: [dir(0, 9), dir(1, 10)], ra: [dir(2, 7), dir(3, 8)], rh: dir(5, 6) };
  })();
  const RIGS = new Set();
  let _vr = 12345;
  const vrand = () => {
    _vr = (_vr * 1103515245 + 12345) % 2147483648;
    return _vr / 2147483648;
  }; // aleatório só do visual (não mexe no sorteio do jogo)
  function makeRig() {
    const R = {
      st: "normal",
      t: 0,
      kW: [0, 0, 0, 0],
      kL: [0, 0, 0, 0],
      dm: [0, 0, 0, 0],
      imp: 0,
      impN: new THREE.Vector3(),
      impMax: 0,
      cts: [],
      obs: [],
      others: [],
      rv: new THREE.Vector3(),
      lr: null,
      area: -9,
      ragMin: 0,
      failed: false,
      willFail: false,
      tilt: 0,
      gB: 0,
      gF: 0,
      stillT: 0,
      camW: 0,
      cq: new THREE.Quaternion(),
      dbg: false,
      tp: false,
      steps: 0,
      hy: 0,
      wobT: 0.5,
      sev: 0,
      sp: 0,
      Q: new THREE.Quaternion(),
      O: new THREE.Vector3(),
      hip: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      fw: new THREE.Vector3(0, 0, 1),
      rt: new THREE.Vector3(1, 0, 0),
      log: [],
      hk: { p: 0, pv: 0, y: 0, yv: 0, r: 0, rv: 0 },
      ho: { y: 0, r: 0, p: 0 },
      ev: [],
      who: "?",
      reach: [0, 0],
      rp: [new THREE.Vector3(), new THREE.Vector3()],
      touch: [0, 0],
      remote: false,
    };
    R.ps = RIGDEF.map(([n, g, o, r, m, cl], i) => ({
      n,
      g,
      o: new THREE.Vector3(...o),
      r,
      w: 1 / m,
      cl,
      rest: RIG_SH.rest[i],
      x: new THREE.Vector3(),
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      tW: new THREE.Vector3(),
      tW0: new THREE.Vector3(),
      tI: new THREE.Vector3(),
      tL: new THREE.Vector3(),
      loc: new THREE.Vector3(),
      ct: 0,
      gnd: 0,
    }));
    R.cons = RIG_SH.cons.map(([a, b, L, k]) => ({ a: R.ps[a], b: R.ps[b], L, k }));
    R.legC = R.cons.findIndex((c) => c.a === R.ps[9]);
    for (const c of R.cons)
      if (c.a === R.ps[9] || c.a === R.ps[10]) {
        c.one = 1;
        c.R = R;
      }
    RIGS.add(R);
    return R;
  }
  const RIG = makeRig();
  RIG.who = "você";
  function rigAnchor(E, g) {
    switch (g) {
      case "legR":
        return E.legs[0].matrix;
      case "legL":
        return E.legs[1].matrix;
      case "torso":
        return E.torso.matrix;
      case "head":
        return E.head.matrix;
      case "armR":
        return _rm3.multiplyMatrices(E.torso.matrix, E.arms[0][0].matrix);
      default:
        return _rm3.multiplyMatrices(E.torso.matrix, E.arms[1][0].matrix);
    }
  }
  // pose-alvo: onde cada ponto do corpo estaria se só a animação mandasse
  function rigTargets(R, E) {
    for (const o of [E.root, E.body, E.torso, E.head, E.legs[0], E.legs[1], E.arms[0][0], E.arms[1][0]])
      o.updateMatrix();
    _rm.multiplyMatrices(E.root.matrix, E.body.matrix);
    for (const p of R.ps) {
      p.loc.copy(p.o).applyMatrix4(rigAnchor(E, p.g));
      p.tW.copy(p.loc).applyMatrix4(_rm);
    }
    if (E.eye) {
      R.eyeT = R.eyeT || new THREE.Vector3();
      R.eyeT.copy(E.eye.position).applyMatrix4(E.head.matrix).applyMatrix4(_rm);
    }
  }
  // referencial do tronco a partir das partículas (quadril, ombros, pescoço)
  function rigFrame(R) {
    const p = R.ps;
    R.hip.addVectors(p[0].x, p[1].x).multiplyScalar(0.5);
    R.up.subVectors(p[5].x, R.hip).normalize();
    R.rt.subVectors(p[3].x, p[2].x);
    R.rt.addScaledVector(R.up, -R.rt.dot(R.up)).normalize();
    R.fw.crossVectors(R.rt, R.up);
    _rm2.makeBasis(R.rt, R.up, R.fw);
    R.Q.setFromRotationMatrix(_rm2);
    R.O.copy(R.hip).sub(_rb.set(0, 0.228, 0).applyQuaternion(R.Q));
    R.tilt = Math.acos(Math.max(-1, Math.min(1, R.up.y)));
  }
  function rigReset(R) {
    for (const p of R.ps) {
      p.x.copy(p.tW);
      p.p.copy(p.tW);
      p.v.set(0, 0, 0);
      p.tW0.copy(p.tW);
    }
    if (R.ft) for (const f of R.ft) f.ok = false;
    const k = R.hk;
    k.p = k.pv = k.y = k.yv = k.r = k.rv = 0;
    R.reach[0] = R.reach[1] = 0;
  }
  function floorAt(x, z, area) {
    if (area < 0)
      for (const h of houses) if (x > h.x + 2 && x < h.x + 8 && z > h.pz0 && z < h.pz1) return 0.3;
    return 0;
  }
  const WALK = { 0: 1, 3: 1, 4: 1 };
  function cellTop(a, b) {
    if (a < 0 || b < 0 || a >= W || b >= H) return 9;
    const t = grid[a * H + b];
    if (WALK[t]) return -1;
    return t === 2 || t === 6 || t === 7 ? HG[a * H + b] : 9;
  }
  // cabeça: batida com componente de lado faz virar, de frente faz jogar pra trás (molas próprias, por cima da pose)
  function headKick(R, nx, nz, s) {
    const k = R.hk,
      side = nx * R.rt.x + nz * R.rt.z,
      front = nx * R.fw.x + nz * R.fw.z;
    s = Math.min(s, 4);
    k.yv += side * s * 2.4 + (vrand() - 0.5) * s * Math.max(0, -front) * 2.2;
    k.rv -= side * s * 1.8 + (vrand() - 0.5) * s * Math.max(0, -front);
    k.pv += -front * s * 3;
  }
  // contato: empurra pra fora, mede a velocidade relativa na normal (impacto) e aplica atrito
  function rigContact(R, p, nx, ny, nz, d, h, vo, soft) {
    const v0 = p.v0 || _rZero,
      vx = v0.x - (vo ? vo.x : 0),
      vy = v0.y - (vo ? vo.y || 0 : 0),
      vz = v0.z - (vo ? vo.z : 0),
      vn = vx * nx + vy * ny + vz * nz; // velocidade que o ponto trazia (não o puxão do músculo)
    if (soft) d *= 0.5;
    p.x.x += nx * d;
    p.x.y += ny * d;
    p.x.z += nz * d;
    p.ct = 1;
    const mu =
      ny > 0.55
        ? RAGST[R.st] && R.st !== "recuperando"
          ? R.drag && p.cl >= 2
            ? 0.08
            : 0.55
          : 0
        : p.cl === 2
          ? 0.3
          : p.cl === 1
            ? 0.15
            : 0; // mãos e cabeça "arrastam" na parede
    if (ny > 0.55) p.gnd = 1;
    if (mu) {
      const tx = p.x.x - p.p.x,
        ty = ny > 0.55 ? 0 : p.x.y - p.p.y,
        tz = p.x.z - p.p.z,
        tn = tx * nx + ty * ny + tz * nz;
      p.x.x -= (tx - tn * nx) * mu;
      if (ny <= 0.55) p.x.y -= (ty - tn * ny) * mu;
      p.x.z -= (tz - tn * nz) * mu;
    }
    let imp = -vn * (vo ? 0.65 : 1);
    if (!vo && !RAGST[R.st]) imp = Math.min(imp, R.rv.length() * 1.1 + 0.5); // parede/móvel: o tranco é a sua velocidade, não o balanço do braço
    if (imp > 0.5 && p.cl === 1 && Math.abs(ny) < 0.7 && !p.kk) {
      p.kk = 1;
      headKick(R, nx, nz, imp * 0.8);
    }
    if (p.cl < 2 && imp > R.imp) {
      R.imp = imp;
      R.impN.set(nx, ny, nz);
    }
    if (R.dbg && R.cts.length < 60)
      R.cts.push(p.x.x - nx * p.r, p.x.y - ny * p.r, p.x.z - nz * p.r, nx, ny, nz);
  }
  function rigCollide(R, p, h) {
    const r = p.r;
    p.ct = 0;
    p.gnd = 0;
    const fy = floorAt(p.x.x, p.x.z, R.area);
    if (p.x.y < fy + r) rigContact(R, p, 0, 1, 0, fy + r - p.x.y, h);
    const a0 = Math.floor((p.x.x - r) / C),
      a1 = Math.floor((p.x.x + r) / C),
      b0 = Math.floor((p.x.z - r) / C),
      b1 = Math.floor((p.x.z + r) / C);
    for (let a = a0; a <= a1; a++)
      for (let b = b0; b <= b1; b++) {
        const top = cellTop(a, b);
        if (top < 0 || p.x.y - r >= top) continue;
        const x = p.x.x,
          y = p.x.y,
          z = p.x.z,
          cx = Math.max(a * C, Math.min(x, (a + 1) * C)),
          cy = Math.max(0, Math.min(y, top)),
          cz = Math.max(b * C, Math.min(z, (b + 1) * C));
        const dx = x - cx,
          dy = y - cy,
          dz = z - cz,
          d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          rigContact(R, p, dx / d, dy / d, dz / d, r - d, h);
          continue;
        }
        const opts = [
          [x - a * C + r, -1, 0, 0, a - 1, b],
          [(a + 1) * C - x + r, 1, 0, 0, a + 1, b],
          [z - b * C + r, 0, 0, -1, a, b - 1],
          [(b + 1) * C - z + r, 0, 0, 1, a, b + 1],
          [top - y + r, 0, 1, 0, -1, -1],
        ];
        let best = null;
        for (const o of opts) {
          if (o[4] >= 0 && cellTop(o[4], o[5]) > y) continue;
          if (!best || o[0] < best[0]) best = o;
        }
        if (best) rigContact(R, p, best[1], best[2], best[3], best[0], h);
      }
    for (const o of R.obs) {
      const cy = Math.max(o.y0, Math.min(p.x.y, o.y1)),
        dx = p.x.x - o.x,
        dy = p.x.y - cy,
        dz = p.x.z - o.z,
        rr = r + o.r,
        d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= rr * rr) continue;
      const d = Math.max(1e-5, Math.sqrt(d2));
      rigContact(R, p, dx / d, dy / d, dz / d, rr - d, h, o.v);
    }
    // corpo dos outros elfos: esfera com esfera, os dois lados cedem um pouco
    for (const O of R.others)
      for (const q of O.ps) {
        const rr = r + q.r,
          dx = p.x.x - q.x.x,
          dy = p.x.y - q.x.y,
          dz = p.x.z - q.x.z,
          d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= rr * rr) continue;
        const d = Math.max(1e-5, Math.sqrt(d2)),
          pen = rr - d;
        rigContact(R, p, dx / d, dy / d, dz / d, pen, h, q.v, true);
      }
  }
  function rigSolve(c) {
    const a = c.a.x,
      b = c.b.x;
    _ra.subVectors(b, a);
    const d = _ra.length();
    if (d < 1e-6) return;
    if (c.one && c.R && !RAGST[c.R.st]) {
      a.addScaledVector(_ra, ((d - c.L) / d) * c.k);
      return;
    } // de pé: a perna mexe só o pé, não puxa o quadril (sem entortar o corpo)
    const w = c.a.w + c.b.w,
      e = ((d - c.L) / d / w) * c.k;
    a.addScaledVector(_ra, e * c.a.w);
    b.addScaledVector(_ra, -e * c.b.w);
  }
  function rigStep(R, h) {
    const ps = R.ps,
      rag = !!RAGST[R.st] && R.st !== "recuperando";
    if (R.remote && R.fd && (R.st === "caindo" || R.st === "ragdoll") && R.tilt < 1.25)
      for (const p of ps)
        if (p.cl < 2 && p.rest.y > 0.4) {
          p.v.x += R.fd[0] * 7 * h;
          p.v.z += R.fd[1] * 7 * h;
        } // cópia do corpo de outro jogador: garante que ele tombe pro lado certo
    for (const p of ps) {
      p.p.copy(p.x);
      p.v.y -= 9.8 * h;
      p.v0 = p.v0 || new THREE.Vector3();
      p.v0.copy(p.v);
      p.x.addScaledVector(p.v, h);
    }
    for (const p of ps) {
      const kl = R.kL[p.cl],
        kw = R.kW[p.cl];
      if (kl > 0) p.x.lerp(p.tL, 1 - Math.exp(-kl * h));
      if (kw > 0) p.x.lerp(p.tI, 1 - Math.exp(-kw * h));
    }
    for (let it = 0; it < 3; it++) for (const c of R.cons) rigSolve(c);
    if (R.phys) for (const p of ps) rigCollide(R, p, h);
    else
      for (const p of ps) {
        p.ct = p.gnd = 0;
        const fy = floorAt(p.x.x, p.x.z, R.area) + p.r;
        if (p.x.y < fy) p.x.y = fy;
      } // em pé: sem colisão (só não afunda no chão)
    for (let it = 0; it < 2; it++) for (const c of R.cons) if (c.k === 1) rigSolve(c); // reforça os ossos depois das colisões
    for (let i = 0; i < 2; i++) {
      const c = R.cons[R.legC + i];
      _ra.subVectors(c.a.x, c.b.x);
      const d = _ra.length(),
        mx = c.L * 1.3;
      if (d > mx) c.a.x.addScaledVector(_ra, -(d - mx) / d);
      else if (d < c.L * 0.97 && !RAGST[R.st]) {
        const dy = c.b.x.y - c.a.x.y,
          hz = Math.sqrt(Math.max(0, (c.L * 0.97) ** 2 - dy * dy));
        let hx = c.a.x.x - c.b.x.x,
          hz2 = c.a.x.z - c.b.x.z,
          hl = Math.hypot(hx, hz2);
        if (hl < 1e-3) {
          hx = -R.fw.x;
          hz2 = -R.fw.z;
          hl = Math.hypot(hx, hz2) || 1;
        }
        if (hl < hz) {
          c.a.x.x = c.b.x.x + (hx / hl) * hz;
          c.a.x.z = c.b.x.z + (hz2 / hl) * hz;
        }
      }
    } // perna: estica até 30%; se o peso desce, ela inclina (topo pra frente) em vez de encolher   // perna: estica no máximo 30%
    const mx = R.st === "recuperando" ? 1.3 : 14;
    for (const p of ps) {
      p.v.subVectors(p.x, p.p).divideScalar(h);
      if (rag) p.v.multiplyScalar(Math.exp(-1.6 * h));
      else p.v.lerp(p.vT, 1 - Math.exp(-R.dm[p.cl] * h)); // amortece em relação ao movimento do próprio alvo (pé plantado fica parado)
      const s = p.v.length();
      if (s > mx) p.v.multiplyScalar(mx / s);
    }
  }
  function rigDrives(R) {
    const D = DRIVE[R.st],
      N = DRIVE.normal,
      dm = DAMP[R.st] || DAMP.normal;
    for (let c = 0; c < 4; c++) {
      R.kW[c] = D.w[c];
      R.kL[c] = D.l[c];
      R.dm[c] = dm[c];
    }
    if (R.st === "instavel") {
      const f = Math.min(1, R.t / R.wobT),
        e = f * f;
      for (let c = 0; c < 4; c++) {
        R.kW[c] = lerp(lerp(N.w[c], D.w[c], R.sev), N.w[c], e);
        R.kL[c] = lerp(D.l[c], 0, e);
      }
    }
    if (R.st === "recuperando") {
      const f = Math.min(1, R.t / 1.3),
        e = f * f * (3 - 2 * f),
        fail = R.willFail && R.t > 0.3 && R.t < 0.6 ? 0.08 : 1;
      for (let c = 0; c < 4; c++) R.kW[c] = N.w[c] * e * fail;
    }
    R.drag =
      (R.st === "caindo" || R.st === "ragdoll") &&
      !(R === RIG && P.dead) &&
      !!R.wantMove &&
      R.rv &&
      Math.hypot(R.rv.x, R.rv.z) > 0.2;
    R.dragT = R.drag ? (R.dragT || 0) + (R.dtl || 0) : 0;
    if (R.drag) {
      R.kL[1] = Math.max(R.kL[1], 8);
      R.kL[2] = Math.max(R.kL[2], 24);
      R.kL[3] = Math.max(R.kL[3], 22);
    } // tentando andar caído: braços e pernas se mexem de verdade
    if (R === RIG && P.dead)
      for (let c = 0; c < 4; c++) {
        R.kW[c] = 0;
        R.kL[c] *= 0.6;
      }
  }
  // impulso no corpo todo (queda, pancada): o tronco vai, as mãos voam, os pés ficam
  function rigImpulse(R, dx, dz, s) {
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    for (const p of R.ps) {
      const k = p.cl === 0 ? 1 : p.cl === 1 ? 1.3 : p.cl === 2 ? 0.5 + vrand() : -0.35;
      p.v.x += dx * s * k;
      p.v.z += dz * s * k;
      p.v.y += s * 0.2 * Math.max(0, k);
      if (p.cl === 2) {
        p.v.x += (vrand() - 0.5) * 3;
        p.v.y += vrand() * 2.5;
        p.v.z += (vrand() - 0.5) * 3;
      }
    }
  }

  // membros que pisam: em pé só os pés; engatinhando, pés (joelhos) e mãos — parado/girando dão passinhos de ajuste,
  // andando seguem uma passada com o membro de apoio plantado onde pisou. Os braços (em pé) acompanham essa passada.
  function rigFeet(R, E, dt, on, crawl) {
    if (!R.ft)
      R.ft = [0, 1, 2, 3].map(() => ({
        pos: new THREE.Vector3(),
        from: new THREE.Vector3(),
        sw: 0,
        t: 0,
        ok: false,
        err: 0,
        dur: 0.15,
        lift: 0.04,
        hx: 0,
        hz: 0,
      }));
    const L = crawl
      ? [
          [0, 9, 0.078, 0],
          [1, 10, 0.078, 0.5],
          [2, 7, 0.075, 0.5],
          [3, 8, 0.075, 0],
        ]
      : [
          [0, 9, 0.078, 0],
          [1, 10, 0.078, 0.5],
        ]; // estado, partícula, altura, fase
    R.nl = L.length;
    if (!on) {
      for (const f of R.ft) f.ok = false;
      R.gaitOn = false;
      return;
    }
    if (R.crawl !== crawl) {
      R.crawl = crawl;
      for (const f of R.ft) f.ok = false;
    }
    const vx = R.rvs.x,
      vz = R.rvs.z,
      sp = Math.hypot(vx, vz),
      ry = E.root.rotation.y,
      c = Math.cos(ry),
      s = Math.sin(ry),
      rp = E.root.position;
    const fy = (f) => floorAt(f.pos.x, f.pos.z, R.area) + f.y0;
    const yr = Math.abs(ry - (R.ry0 ?? ry));
    R.ry0 = ry;
    R.idleT = sp < 0.05 && yr < 0.004 ? (R.idleT || 0) + dt : 0;
    const settle = R.idleT > 2.5; // parado uns 2,5 s: pernas voltam retas
    for (const [k, pi, y0] of L) {
      const f = R.ft[k];
      f.y0 = y0;
      if (crawl) {
        const t = R.ps[pi].tW;
        f.hx = t.x;
        f.hz = t.z;
      } // engatinhando: casa = onde a pose põe joelho/mão
      else {
        const lz = settle ? 0 : -0.015,
          ht = R.ps[k].tW;
        f.hx = ht.x + lz * s;
        f.hz = ht.z + lz * c;
      } // em pé: embaixo do quadril, um tiquinho atrás (peso pra frente)
      if (!f.ok) {
        f.pos.set(f.hx, 0, f.hz);
        f.pos.y = fy(f);
        f.sw = 0;
        f.ok = true;
      }
    }
    R.gaitOn = sp > 0.35;
    if (R.gaitOn) {
      // ---- andando: passada ----
      const pn = R.panic || 0,
        dx = vx / sp,
        dz = vz / sp,
        LM = crawl ? 0.09 : 0.13,
        cad = Math.max(1.6, Math.min((sp > 3 ? 3.9 : 2.8) + pn * 1.3, (sp / (4 * LM)) * (1 + pn * 0.35)));
      const slip = Math.max(0, 1 - (2.15 * LM) / ((sp * 0.6) / cad));
      R.gph = (R.gph || 0) + cad * dt;
      const lift = crawl ? 0.04 : 0.05 + Math.min(sp, 4) * 0.016 + (R.panic || 0) * 0.05;
      const SF = 0.6; // fração do ciclo com o pé no chão
      for (const [k, pi, y0, ph] of L) {
        const f = R.ft[k],
          u = (R.gph + ph) % 1,
          sw = u >= SF;
        if (sw) {
          if (!f.sw) {
            f.sw = 1;
            f.from.copy(f.pos);
          }
          const e = (u - SF) / (1 - SF),
            q = e * e * e * (e * (6 * e - 15) + 10),
            lx = f.hx + dx * LM * 1.3,
            lz = f.hz + dz * LM * 1.3; // passo: sobe cedo, vai pra frente suave, pousa macio
          f.pos.x = f.from.x + (lx - f.from.x) * q;
          f.pos.z = f.from.z + (lz - f.from.z) * q;
          f.pos.y = fy(f) + Math.pow(Math.sin(Math.PI * Math.min(1, e * 1.1)), 0.8) * lift;
        } else {
          if (f.sw) {
            f.sw = 0;
            R.stepN = (R.stepN || 0) + 1;
          }
          f.pos.x += vx * slip * dt;
          f.pos.z += vz * slip * dt;
          let rx = f.pos.x - f.hx,
            rz = f.pos.z - f.hz;
          const al = rx * dx + rz * dz,
            la = -rx * dz + rz * dx;
          const al2 = Math.max(-LM * 0.85, Math.min(LM * 1.3, al)),
            la2 = Math.max(-0.04, Math.min(0.04, la));
          f.pos.x = f.hx + dx * al2 - dz * la2;
          f.pos.z = f.hz + dz * al2 + dx * la2;
          f.pos.y = fy(f);
        }
        f.err = 0;
      }
    } else {
      // ---- parado ou girando: passinhos de ajuste, um membro por vez ----
      R.gph = 0;
      const thr = settle ? 0.012 : crawl ? 0.08 : 0.07,
        dur = crawl ? 0.26 : settle ? 0.28 : 0.22;
      for (const [k] of L) {
        const f = R.ft[k];
        f.err = Math.hypot(f.pos.x - f.hx, f.pos.z - f.hz);
      }
      if (!L.some(([k]) => R.ft[k].sw === 2)) {
        let best = -1,
          be = thr;
        for (const [k] of L) {
          const f = R.ft[k];
          f.sw = 0;
          const e = f.err * (k === R.lastFoot ? 0.6 : 1);
          if (e > be) {
            be = e;
            best = k;
          }
        }
        if (best >= 0) {
          const f = R.ft[best];
          f.sw = 2;
          f.t = 0;
          f.from.copy(f.pos);
          f.dur = dur;
          f.lift = 0.035;
          R.lastFoot = best;
          R.stepN = (R.stepN || 0) + 1;
        }
      }
      for (const [k] of L) {
        const f = R.ft[k];
        if (f.sw === 2) {
          f.t += dt / f.dur;
          const e = Math.min(1, f.t),
            q = e * e * (3 - 2 * e);
          f.pos.x = f.from.x + (f.hx - f.from.x) * q;
          f.pos.z = f.from.z + (f.hz - f.from.z) * q;
          f.pos.y = fy(f) + Math.sin(Math.PI * e) * f.lift;
          if (f.t >= 1) f.sw = 0;
        } else f.pos.y = fy(f);
      }
    }
    for (const [k, pi] of L) {
      const f = R.ft[k];
      if (pi > 8) {
        const ox = f.pos.x - rp.x,
          oz = f.pos.z - rp.z;
        let lx = ox * c - oz * s;
        const lz = ox * s + oz * c;
        lx = k ? Math.max(0.05, lx) : Math.min(-0.05, lx);
        f.pos.x = rp.x + lx * c + lz * s;
        f.pos.z = rp.z - lx * s + lz * c;
      } // pé nunca cruza pro lado do outro
      R.ps[pi].tW.copy(f.pos);
    }
    R.kW[3] = Math.max(R.kW[3], 90);
    R.dm[3] = Math.max(R.dm[3], 14);
    if (crawl) {
      R.kW[2] = Math.max(R.kW[2], 70);
      R.dm[2] = Math.max(R.dm[2], 14);
    }
  }
  // caído tentando andar: o corpo vira de barriga pra baixo, cabeça pra onde você vai — aí os braços puxam o chão pra frente
  function rigDragPose(R, dt) {
    if (!R.drag) {
      R.dd = null;
      return;
    }
    const vx = R.rv.x,
      vz = R.rv.z,
      l = Math.hypot(vx, vz) || 1;
    if (!R.dd) R.dd = new THREE.Vector3(vx / l, 0, vz / l);
    else {
      R.dd.x += (vx / l - R.dd.x) * Math.min(1, dt * 4);
      R.dd.z += (vz / l - R.dd.z) * Math.min(1, dt * 4);
      R.dd.normalize();
    }
    const d = R.dd,
      X = _rc.set(d.z, 0, -d.x),
      Y = d,
      Z = _rd.set(0, -1, 0);
    _rm2.makeBasis(X, Y, Z);
    _rq.setFromRotationMatrix(_rm2);
    const rp = R.lr,
      hy = floorAt(rp.x, rp.z, R.area) + 0.15;
    _re.set(rp.x - d.x * 0.12, hy, rp.z - d.z * 0.12).sub(_ra.set(0, 0.228, 0).applyQuaternion(_rq));
    for (const p of R.ps) if (p.cl < 2) p.tW.copy(p.rest).applyQuaternion(_rq).add(_re);
    const e = Math.min(1, (R.dragT || 0) / 1.1);
    R.kW[0] = Math.max(R.kW[0], 2.8 * e * e);
    R.kW[1] = Math.max(R.kW[1], 2.2 * e * e);
  }
  // mãos que encostam: se tem parede, móvel ou outro elfo perto da mão, ela vai até lá e apoia
  const _rbox = [];
  function rigReach(R, E, dt, on) {
    for (let i = 0; i < 2; i++) {
      const h = R.ps[7 + i],
        o = h.tW;
      let best = 0.34,
        bx = 0,
        by = 0,
        bz = 0;
      if (on) {
        const a0 = Math.floor((o.x - 0.4) / C),
          a1 = Math.floor((o.x + 0.4) / C),
          b0 = Math.floor((o.z - 0.4) / C),
          b1 = Math.floor((o.z + 0.4) / C);
        for (let a = a0; a <= a1; a++)
          for (let b = b0; b <= b1; b++) {
            const top = cellTop(a, b);
            if (top < 0 || o.y > top + 0.25) continue;
            const cx = Math.max(a * C, Math.min(o.x, (a + 1) * C)),
              cy = Math.max(0, Math.min(o.y, top)),
              cz = Math.max(b * C, Math.min(o.z, (b + 1) * C)),
              d = Math.hypot(o.x - cx, o.y - cy, o.z - cz);
            if (d < best && d > 1e-4) {
              best = d;
              bx = cx;
              by = cy;
              bz = cz;
            }
          }
        for (const O of R.others)
          for (const q of O.ps)
            if (q.cl === 0) {
              const d = Math.max(1e-4, q.x.distanceTo(o) - q.r);
              if (d < best) {
                best = d;
                _ra.subVectors(o, q.x).normalize();
                bx = q.x.x + _ra.x * q.r;
                by = q.x.y + _ra.y * q.r;
                bz = q.x.z + _ra.z * q.r;
              }
            }
      }
      let w = 0;
      if (best < 0.34) {
        w = Math.min(1, (0.34 - best) / 0.2) * 0.9;
        _ra.set(o.x - bx, o.y - by, o.z - bz).normalize();
        _rb.set(bx, by, bz).addScaledVector(_ra, h.r + 0.005);
        if (R.reach[i] < 0.02) R.rp[i].copy(_rb);
        else R.rp[i].lerp(_rb, Math.min(1, dt * 10));
      }
      R.reach[i] += (w - R.reach[i]) * Math.min(1, dt * (w > R.reach[i] ? 7 : 4));
      R.touch[i] = w > 0 ? 1 : 0;
      if (R.reach[i] > 0.01) h.tW.lerp(R.rp[i], R.reach[i]);
    }
  }
  // escreve o resultado da física nos ossos do modelo
  function rigApply(R, E, dt) {
    const p = R.ps;
    rigFrame(R);
    // suavização de saída: em pé, os ossos chegam na pose da física com um pequeno atraso (some o tremor fino)
    const smooth = !RAGST[R.st] || R.st === "recuperando",
      ka = 1 - Math.exp(-dt * (smooth ? 22 : 13)),
      kb = 1 - Math.exp(-dt * (smooth ? 28 : 16)); // caído também suaviza (sem tremedeira)
    if (!R.sq) {
      R.sq = {
        b: new THREE.Quaternion(),
        bp: new THREE.Vector3(),
        l: [new THREE.Quaternion(), new THREE.Quaternion()],
        a: [new THREE.Quaternion(), new THREE.Quaternion()],
        h: new THREE.Quaternion(),
        ls: [1, 1],
        init: false,
      };
    }
    const S = R.sq,
      first = !S.init;
    S.init = true;
    _rq.copy(E.root.quaternion).invert();
    _rq2.copy(_rq).multiply(R.Q);
    if (first) S.b.copy(_rq2);
    else S.b.slerp(_rq2, kb);
    E.body.quaternion.copy(S.b);
    _rb.copy(R.O).sub(E.root.position).applyQuaternion(_rq);
    if (first) S.bp.copy(_rb);
    else S.bp.lerp(_rb, kb);
    E.body.position.copy(S.bp);
    _rq2.copy(R.Q).invert();
    const inv = _rq2;
    const seg = (a, b, rest, o, q) => {
      _ra.subVectors(p[b].x, p[a].x).applyQuaternion(inv).normalize();
      _rq.setFromUnitVectors(rest, _ra);
      if (first) q.copy(_rq);
      else q.slerp(_rq, ka);
      o.quaternion.copy(q);
    };
    seg(0, 9, RIG_SH.rl[0], E.legs[0], S.l[0]);
    seg(1, 10, RIG_SH.rl[1], E.legs[1], S.l[1]);
    for (let i = 0; i < 2; i++) {
      const L = R.cons[R.legC + i].L,
        d = p[i].x.distanceTo(p[9 + i].x),
        t = Math.max(1, Math.min(1.15, d / L));
      S.ls[i] += (t - S.ls[i]) * ka;
      E.legs[i].scale.set(1, S.ls[i], 1);
    } // perna estica um pouco (desenho animado)
    seg(2, 7, RIG_SH.ra[0], E.arms[0][0], S.a[0]);
    seg(3, 8, RIG_SH.ra[1], E.arms[1][0], S.a[1]);
    // cabeça: molas de batida + desvio por consulta (encostando em algo), as duas suaves e com limite
    const k = R.hk,
      cl = (v, m) => Math.max(-m, Math.min(m, v)),
      ho = R.ho;
    k.yv += (-k.y * 40 - k.yv * 12.5) * dt;
    k.y = cl(k.y + k.yv * dt, 0.75);
    k.rv += (-k.r * 40 - k.rv * 12.5) * dt;
    k.r = cl(k.r + k.rv * dt, 0.5);
    k.pv += (-k.p * 40 - k.pv * 12.5) * dt;
    k.p = cl(k.p + k.pv * dt, 0.55);
    _ra.subVectors(p[6].x, p[5].x).applyQuaternion(inv).normalize();
    _rq.setFromUnitVectors(RIG_SH.rh, _ra);
    _rq
      .multiply(_rq2.setFromAxisAngle(_rY, R.hy + k.y + ho.y))
      .multiply(_rq2.setFromEuler(_reu.set(-k.p - ho.p, 0, k.r + ho.r)));
    if (first) S.h.copy(_rq);
    else S.h.slerp(_rq, ka);
    E.head.quaternion.copy(S.h);
  }
  // ---------- colliders das partes do corpo: SÓ CONSULTA ----------
  // Acompanham os ossos e servem pra detectar contato (reações visuais, interações futuras).
  // Não entram em nenhum resolvedor: não empurram, não bloqueiam, não mudam velocidade nem posição de nada.
  const BODYDEF = [
    // nome, osso, tipo, dados no espaço do osso (caixa: centro + meia-medida; cápsula: ponta a, ponta b, raio)
    ["cabeça", "head", "box", [0, 0.21, -0.026], [0.41, 0.245, 0.31]],
    ["tronco", "torso", "box", [0, 0.114, 0.014], [0.25, 0.23, 0.225]],
    ["braçoD", "armR", "cap", [-0.05, 0, 0], [-0.05, -0.27, 0], 0.12],
    ["braçoE", "armL", "cap", [0.05, 0, 0], [0.05, -0.27, 0], 0.12],
    ["pernaD", "legR", "cap", [0, -0.01, 0.03], [0, -0.2, 0.03], 0.12],
    ["pernaE", "legL", "cap", [0, -0.01, 0.03], [0, -0.2, 0.03], 0.12],
  ];
  function boneOf(E, g) {
    return g === "head"
      ? E.head
      : g === "torso"
        ? E.torso
        : g === "armR"
          ? E.arms[0][0]
          : g === "armL"
            ? E.arms[1][0]
            : g === "legR"
              ? E.legs[0]
              : E.legs[1];
  }
  // esferas de amostra que cobrem cada volume (usadas pelas consultas); calculadas depois da pose final
  function bodyBuild(R, E) {
    E.root.updateMatrixWorld(true);
    if (!R.body)
      R.body = BODYDEF.map(([n, g, t, a, b, r]) => {
        const o = {
          n,
          g,
          t,
          a: new THREE.Vector3(...a),
          b: new THREE.Vector3(...b),
          r,
          wa: new THREE.Vector3(),
          wb: new THREE.Vector3(),
          q: new THREE.Quaternion(),
          s: [],
          hit: null,
        };
        if (t === "box") {
          const rs = Math.min(...b),
            off = (h) => (h > rs + 1e-3 ? [-(h - rs), 0, h - rs] : [0]);
          for (const x of off(b[0]))
            for (const y of off(b[1]))
              for (const z of off(b[2]))
                o.s.push({
                  l: new THREE.Vector3(a[0] + x, a[1] + y, a[2] + z),
                  r: rs,
                  w: new THREE.Vector3(),
                });
        } else
          for (const f of [0, 0.5, 1])
            o.s.push({ l: new THREE.Vector3().lerpVectors(o.a, o.b, f), r, w: new THREE.Vector3() });
        return o;
      });
    for (const c of R.body) {
      const M = boneOf(E, c.g).matrixWorld;
      c.wa.copy(c.a).applyMatrix4(M);
      c.wb.copy(c.b).applyMatrix4(M);
      boneOf(E, c.g).getWorldQuaternion(c.q);
      for (const s of c.s) s.w.copy(s.l).applyMatrix4(M);
    }
  }
  // consulta: penetração de uma esfera na grade (não corrige nada, só mede)
  function qSphereGrid(x, y, z, r, out) {
    const a0 = Math.floor((x - r) / C),
      a1 = Math.floor((x + r) / C),
      b0 = Math.floor((z - r) / C),
      b1 = Math.floor((z + r) / C);
    let best = 0;
    for (let a = a0; a <= a1; a++)
      for (let b = b0; b <= b1; b++) {
        const top = cellTop(a, b);
        if (top < 0 || y - r >= top) continue;
        const cx = Math.max(a * C, Math.min(x, (a + 1) * C)),
          cy = Math.max(0, Math.min(y, top)),
          cz = Math.max(b * C, Math.min(z, (b + 1) * C)),
          dx = x - cx,
          dy = y - cy,
          dz = z - cz,
          d = Math.hypot(dx, dy, dz);
        if (d >= r) continue;
        const pen = r - d;
        if (d > 1e-6) {
          out.x += (dx / d) * pen;
          out.y += (dy / d) * pen;
          out.z += (dz / d) * pen;
        }
        if (pen > best) best = pen;
      }
    return best;
  }
  // contatos de cada parte (mundo + outros elfos) e eventos de entrar/sair; daqui saem só reações VISUAIS
  function bodyQuery(R, dt, now) {
    const W = new THREE.Vector3(),
      O = new THREE.Vector3();
    for (const c of R.body) {
      W.set(0, 0, 0);
      O.set(0, 0, 0);
      let dw = 0,
        dob = 0,
        who = null;
      for (const s of c.s) {
        dw = Math.max(dw, qSphereGrid(s.w.x, s.w.y, s.w.z, s.r, W));
        for (const Q of R.others)
          if (Q.body)
            for (const c2 of Q.body)
              for (const s2 of c2.s) {
                const dx = s.w.x - s2.w.x,
                  dy = s.w.y - s2.w.y,
                  dz = s.w.z - s2.w.z,
                  d = Math.hypot(dx, dy, dz),
                  pen = s.r + s2.r - d;
                if (pen > 0 && d > 1e-6) {
                  O.x += (dx / d) * pen;
                  O.y += (dy / d) * pen;
                  O.z += (dz / d) * pen;
                  if (pen > dob) {
                    dob = pen;
                    who = Q.who + ":" + c2.n;
                  }
                }
              }
      }
      const was = c.hit;
      c.hit = (dw > 0.005 ? "mundo" : "") + (dob > 0.005 ? (dw > 0.005 ? "+" : "") + who : "") || null;
      c.push = c.push || new THREE.Vector3();
      c.push.copy(W).add(O);
      c.depth = Math.max(dw, dob);
      if (!!was !== !!c.hit || (was && c.hit && was !== c.hit)) {
        R.ev.push([+now.toFixed(1), c.hit ? "encostou" : "soltou", c.n, c.hit || was]);
        if (R.ev.length > 8) R.ev.shift();
      }
    }
    // cabeça encostando: vira e tomba pra longe, com atraso; encostou rápido = batida (mola)
    const h = R.body[0],
      side = h.push.x * R.rt.x + h.push.z * R.rt.z,
      front = h.push.x * R.fw.x + h.push.z * R.fw.z,
      lim = (v, m) => Math.max(-m, Math.min(m, v));
    const ty = lim(side * 2.6, 0.45),
      tr = lim(-side * 2.2, 0.35),
      tp = lim(front * 2.6, 0.4),
      kk = 1 - Math.exp(-dt * 7);
    R.ho.y += (ty - R.ho.y) * kk;
    R.ho.r += (tr - R.ho.r) * kk;
    R.ho.p += (tp - R.ho.p) * kk;
    const dd = (h.depth - (R.hd0 || 0)) / Math.max(dt, 1e-3);
    R.hd0 = h.depth;
    if (dd > 0.8 && !RAGST[R.st] && !(R.hkT > now - 0.35)) {
      R.hkT = now;
      const l = Math.hypot(h.push.x, h.push.z) || 1;
      headKick(R, h.push.x / l, h.push.z / l, Math.min(3, dd * 0.8));
    }
  }
  // API de consulta pra jogabilidade futura (ex.: presente acertando cabeça, morador agarrando braço)
  const BODYQ = {
    overlapSphere(x, y, z, r, area) {
      const L = [];
      for (const R of RIGS) {
        if (!R.on || !R.body || (area != null && R.area !== area)) continue;
        for (const c of R.body)
          if (c.s.some((s) => Math.hypot(s.w.x - x, s.w.y - y, s.w.z - z) < s.r + r)) {
            L.push({ quem: R.who, parte: c.n });
          }
      }
      return L;
    },
    ray(o, d, max, area) {
      let best = null;
      for (const R of RIGS) {
        if (!R.on || !R.body || (area != null && R.area !== area)) continue;
        for (const c of R.body)
          for (const s of c.s) {
            _ra.subVectors(s.w, o);
            const t = _ra.dot(d);
            if (t < 0 || t > max) continue;
            const q = _ra.lengthSq() - t * t;
            if (q > s.r * s.r) continue;
            const th = t - Math.sqrt(s.r * s.r - q);
            if (!best || th < best.t) best = { t: th, quem: R.who, parte: c.n };
          }
      }
      return best;
    },
    contatos(R) {
      return R.body ? R.body.filter((c) => c.hit).map((c) => ({ parte: c.n, com: c.hit })) : [];
    },
  };
  function rigObstacles(R, area) {
    const L = R.obs;
    L.length = 0;
    for (const m of mons)
      if (m.area === area)
        L.push(
          m.type === "dog"
            ? { x: m.x, z: m.z, y0: 0.15, y1: 0.45, r: 0.25, v: null }
            : { x: m.x, z: m.z, y0: 0.2, y1: 1.55, r: 0.27, v: null },
        );
    R.others.length = 0;
    for (const O of RIGS)
      if (O !== R && O.on && O.area === area && O.hip.distanceTo(R.hip) < 2.5) R.others.push(O);
  }
  function rigUpdate(R, E, dt, now, area) {
    R.dtl = dt;
    if (R.noSim) {
      R.t += dt;
      if (!R.remote) rigState(dt, now);
      return;
    } // teste: sem corpo visual nenhum, o jogo tem que andar igual
    R.hy = E.head.rotation.y;
    R.on = true;
    rigTargets(R, E);
    const rp = E.root.position;
    if (!R.lr || R.lr.distanceTo(rp) > 1.2 || R.area !== area) {
      R.lr = (R.lr || new THREE.Vector3()).copy(rp);
      R.area = area;
      rigReset(R);
    }
    R.rv.subVectors(rp, R.lr).divideScalar(Math.max(dt, 1e-3));
    if (R.rv.length() > 8) R.rv.set(0, 0, 0);
    R.lr.copy(rp);
    R.rvs = R.rvs || new THREE.Vector3();
    R.rvs.lerp(R.rv, Math.min(1, dt * 12));
    rigFrame(R);
    _rm2.compose(R.O, R.Q, _rone);
    for (const p of R.ps) p.tL.copy(p.loc).applyMatrix4(_rm2);
    for (const p of R.ps) p.kk = 0;
    R.phys = RAGST[R.st] && !(R.st === "recuperando" && R.t > 0.7);
    rigDrives(R);
    rigFeet(
      R,
      E,
      dt,
      (R.st === "normal" || R.st === "instavel" || (R.st === "recuperando" && R.t > 0.8)) &&
        !R.noFeet &&
        !R.airy,
      !!R.crawlReq,
    );
    rigDragPose(R, dt);
    rigObstacles(R, area);
    rigReach(R, E, dt, (R.st === "normal" || R.st === "instavel") && !R.noReach && !R.crawlReq);
    R.cts.length = 0;
    R.imp = 0;
    const n = Math.max(1, Math.ceil(dt / (1 / 120) - 1e-6)),
      h = dt / n;
    R.steps = n;
    for (const p of R.ps) {
      p.vT = p.vT || new THREE.Vector3();
      p.vT.subVectors(p.tW, p.tW0).divideScalar(Math.max(dt, 1e-3));
      if (p.vT.length() > 10) p.vT.copy(R.rv);
    }
    for (let i = 0; i < n; i++) {
      const al = (i + 1) / n;
      for (const p of R.ps) p.tI.lerpVectors(p.tW0, p.tW, al);
      rigStep(R, h);
    } // alvo interpolado dentro do quadro: sem degraus
    for (const p of R.ps) p.tW0.copy(p.tW); // passos de ~1/120 s
    R.t += dt;
    R.rp0 = R.rp0 || new THREE.Vector3();
    R.rp0.copy(rp);
    if (!R.remote) rigState(dt, now);
    rigApply(R, E, dt);
    bodyBuild(R, E);
    bodyQuery(R, dt, now);
    if (R.dbg) dbgDraw();
  }
  function rigOff(R) {
    R.on = false;
    R.lr = null;
  }
  // ---------- só o seu elfo: estados e consequências ----------
  function rigSet(st, now) {
    const R = RIG;
    R.st = st;
    R.t = 0;
    R.stillT = 0;
    P.ragUntil = 0;
    P.groggy = RAGST[st] ? 1 : 0; // caído você ainda se arrasta (devagar e meio sem rumo)

    if (st === "recuperando") {
      R.willFail = !R.failed && Math.random() < 0.1;
      P.crouch = false;
    }
    if (st === "normal") R.failed = false;
    R.log.push([+now.toFixed(2), st]);
    if (R.log.length > 30) R.log.shift();
  }
  function rigFall(dx, dz, s, minRag, now) {
    if (P.hidden) return;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    rigImpulse(RIG, dx, dz, s);
    RIG.ragMin = minRag;
    rigSet("caindo", now);
    P.emote = null;
    P.kbx = dx * s * 0.55;
    P.kbz = dz * s * 0.55;
    P.cvx = P.cvz = 0;
    P.ragN = (P.ragN || 0) + 1;
    P.ragD = [
      +dx.toFixed(2),
      +dz.toFixed(2),
      isFinite(minRag) ? minRag + 0.6 : -1,
      +Math.min(1.5, s / 3).toFixed(2),
    ];
  }
  // desequilíbrio proporcional à velocidade (0 = nada, 1 = quase caindo)
  function rigWobble(sev, now) {
    const R = RIG;
    sev = Math.max(0, Math.min(1, sev));
    if (R.st === "instavel" && sev <= R.sev * (1 - R.t / R.wobT)) return;
    R.sev = sev;
    R.wobT = 0.25 + 0.75 * sev;
    rigSet("instavel", now);
  }
  // trombada do controlador (a raiz parou numa parede): o corpo continua indo e volta com o tranco, na medida da velocidade
  function rigBump(nx, nz, v, now) {
    const R = RIG;
    if (R.st !== "normal" && R.st !== "instavel") return;
    for (const p of R.ps)
      if (p.cl !== 3) {
        const k = p.cl === 1 ? 0.75 : p.cl === 2 ? 0.9 : 0.4;
        p.v.x += nx * v * k;
        p.v.z += nz * v * k;
      }
    headKick(R, nx, nz, v);
    if (v > RIGLIM.queda) {
      rigFall(nx, nz, 0.9, 0.9, now);
      noise(0.2, 0.4, 0, 180);
      toast("Tropeçou!");
    } else if (v > RIGLIM.leve) rigWobble((v - RIGLIM.leve) / (RIGLIM.queda - RIGLIM.leve), now);
  }
  function rigState(dt, now) {
    const R = RIG,
      imp = R.imp;
    R.impMax = Math.max(R.impMax * Math.exp(-dt * 1.2), imp);
    let sp = 0;
    R.gB = 0;
    R.gF = 0;
    for (const i of [9, 10]) {
      const q = R.ps[i];
      if (q.x.y - q.r < floorAt(q.x.x, q.x.z, R.area) + 0.03) R.gF++;
    }
    if (RAGST[R.st] && !R.remote && R.rp0 && !R.noSim) {
      const dx = R.rp0.x - R.hip.x,
        dz = R.rp0.z - R.hip.z,
        d = Math.hypot(dx, dz);
      if (d > 0.25) {
        const k =
          (Math.min(1, dt * (P.groggy && Math.hypot(P.cvx || 0, P.cvz || 0) > 0.15 ? 7 : 3)) * (d - 0.25)) /
          d;
        for (const p of R.ps) {
          p.x.x += dx * k;
          p.x.z += dz * k;
          p.p.x += dx * k;
          p.p.z += dz * k;
        }
      }
    } // corpo caído acompanha o cone (só nessa direção)
    const vref = RAGST[R.st] ? _rZero : R.rv;
    for (const p of R.ps) {
      if (p.cl === 0) sp = Math.max(sp, p.v.distanceTo(vref));
      if (p.gnd && p.cl < 2) R.gB = 1;
    }
    R.sp = sp;
    // a transição de estado só depende de tempo e de eventos do jogo (cone, pancada, tecla) — nunca do corpo visual
    switch (R.st) {
      case "instavel":
        if (R.t > R.wobT) rigSet("normal", now);
        break;
      case "caindo":
        if (R.t > 0.4) rigSet("ragdoll", now);
        break;
      case "ragdoll":
        if (!P.dead && R.t >= R.ragMin) rigSet("recuperando", now);
        break;
      case "recuperando":
        if (R.willFail && !R.failed && R.t > 0.45) {
          R.failed = true;
          rigFall(Math.random() - 0.5, Math.random() - 0.5, 0.6, 0.35, now);
        } else if (R.t > 1.25) rigSet("normal", now);
        break;
    }
  }
  // fator de velocidade enquanto desequilibrado (some aos poucos)
  function rigSpeed() {
    const R = RIG;
    if (R.st !== "instavel") return 1;
    return 1 - 0.5 * R.sev * Math.max(0, 1 - R.t / R.wobT);
  }
  function copyPose(a, b) {
    b.body.position.copy(a.body.position);
    b.body.quaternion.copy(a.body.quaternion);
    b.legs.forEach((l, i) => l.quaternion.copy(a.legs[i].quaternion));
    b.arms.forEach(([g], i) => g.quaternion.copy(a.arms[i][0].quaternion));
    b.head.quaternion.copy(a.head.quaternion);
  }
  // ---------- debug visual da física (F3) ----------
  let DBG = null;
  const DBGCOL = {
    normal: 0x40ff80,
    instavel: 0xffe040,
    caindo: 0xff9030,
    ragdoll: 0xff3040,
    recuperando: 0x40d0ff,
  };
  function dbgBuild() {
    const g = new THREE.Group();
    const sph = RIG.ps.map((p) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(1, 10, 7),
        new THREE.MeshBasicMaterial({
          color: 0x40ff80,
          wireframe: true,
          depthTest: false,
          transparent: true,
          opacity: 0.75,
          fog: false,
        }),
      );
      m.scale.setScalar(p.r);
      m.renderOrder = 998;
      g.add(m);
      return m;
    });
    const N = 1400,
      lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    lg.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    const ls = new THREE.LineSegments(
      lg,
      new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, fog: false }),
    );
    ls.frustumCulled = false;
    ls.renderOrder = 999;
    g.add(ls);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(RIG.ps.length * 3), 3));
    const pts = new THREE.Points(
      tg,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 5,
        sizeAttenuation: false,
        depthTest: false,
        fog: false,
        transparent: true,
      }),
    );
    pts.frustumCulled = false;
    pts.renderOrder = 999;
    g.add(pts);
    const el = document.createElement("div");
    el.id = "dbg";
    el.style.cssText =
      "position:absolute;left:12px;top:64px;font:12px/1.35 ui-monospace,monospace;color:#d8ffe0;background:rgba(0,0,0,.55);padding:8px 10px;border-radius:6px;white-space:pre;pointer-events:none;z-index:50";
    $("game").appendChild(el);
    scene.add(g);
    DBG = { g, sph, ls, pts, el };
  }
  function dbgDraw() {
    if (!DBG) dbgBuild();
    const R = RIG,
      D = DBG;
    D.g.visible = true;
    D.el.style.display = "block";
    const col = new THREE.Color(DBGCOL[R.st]);
    R.ps.forEach((p, i) => {
      const m = D.sph[i];
      m.position.copy(p.x);
      m.material.color.copy(p.gnd || (p.cl === 2 && R.touch[i - 7]) ? new THREE.Color(0xffffff) : col);
      m.visible = !(i === 6 && !R.tp && R.camW < 0.5);
    });
    const pa = D.ls.geometry.attributes.position.array,
      ca = D.ls.geometry.attributes.color.array;
    let k = 0;
    const L = (a, b, r, g, bl) => {
      if (k >= pa.length) return;
      pa[k] = a.x;
      pa[k + 1] = a.y;
      pa[k + 2] = a.z;
      pa[k + 3] = b.x;
      pa[k + 4] = b.y;
      pa[k + 5] = b.z;
      ca[k] = ca[k + 3] = r;
      ca[k + 1] = ca[k + 4] = g;
      ca[k + 2] = ca[k + 5] = bl;
      k += 6;
    };
    for (const O of RIGS)
      if (O.on && O.area === R.area)
        for (const c of O.cons) {
          const s = c.k === 1 ? 0.85 : 0.5;
          L(c.a.x, c.b.x, O === R ? s : s * 0.6, O === R ? s : s * 0.6, s);
        } // ossos (os dos outros em azulado)
    for (const p of R.ps) if (R.kW[p.cl] > 0) L(p.x, p.tW, 0.2, 0.6, 0.2); // puxão pro alvo
    for (let i = 0; i < 2; i++) if (R.reach[i] > 0.05) L(R.ps[2 + i].x, R.rp[i], 1, 0.4, 1); // mão procurando onde encostar
    for (let i = 0; i < R.cts.length; i += 6) {
      _ra.set(R.cts[i], R.cts[i + 1], R.cts[i + 2]);
      _rb
        .set(R.cts[i + 3], R.cts[i + 4], R.cts[i + 5])
        .multiplyScalar(0.25)
        .add(_ra);
      L(_ra, _rb, 1, 0.15, 0.15);
    } // contatos
    _ra.copy(R.hip);
    _rb
      .copy(R.ps[0].v)
      .add(R.ps[1].v)
      .multiplyScalar(0.5 * 0.15)
      .add(_ra);
    L(_ra, _rb, 1, 1, 0.2); // velocidade
    _rb.copy(R.up).multiplyScalar(0.45).add(_ra);
    L(_ra, _rb, 0.3, 0.8, 1); // "pra cima" do tronco
    _ra.set(R.hip.x, floorAt(R.hip.x, R.hip.z, R.area) + 0.01, R.hip.z);
    for (let a = 0; a < 8; a++) {
      const a0 = (a / 8) * 6.283,
        a1 = ((a + 1) / 8) * 6.283;
      _rc.set(_ra.x + Math.cos(a0) * 0.3, _ra.y, _ra.z + Math.sin(a0) * 0.3);
      _rd.set(_ra.x + Math.cos(a1) * 0.3, _ra.y, _ra.z + Math.sin(a1) * 0.3);
      const g = R.gF ? 1 : 0.4;
      L(_rc, _rd, g, g, g);
    } // sonda de chão
    for (const Q of RIGS)
      if (Q.on && Q.body && Q.area === R.area)
        for (const c of Q.body) {
          const hit = !!c.hit,
            cr = hit ? 1 : 0.2,
            cg = hit ? 0.25 : 0.85,
            cb = hit ? 0.25 : 1; // colliders das partes (só consulta): ciano, vermelho quando encostam
          if (c.t === "box") {
            const h = BODYDEF.find((d) => d[0] === c.n)[4],
              cs = [];
            for (const sx of [-1, 1])
              for (const sy of [-1, 1])
                for (const sz of [-1, 1])
                  cs.push(
                    new THREE.Vector3(c.a.x + sx * h[0], c.a.y + sy * h[1], c.a.z + sz * h[2]).applyMatrix4(
                      boneOf(Q === RIG ? ELF : [...remotes.values()].find((r) => r.rig === Q).E, c.g)
                        .matrixWorld,
                    ),
                  );
            for (const [i, j] of [
              [0, 1],
              [2, 3],
              [4, 5],
              [6, 7],
              [0, 2],
              [1, 3],
              [4, 6],
              [5, 7],
              [0, 4],
              [1, 5],
              [2, 6],
              [3, 7],
            ])
              L(cs[i], cs[j], cr, cg, cb);
          } else {
            _rc.subVectors(c.wb, c.wa).normalize();
            _rd.set(1, 0, 0);
            if (Math.abs(_rc.x) > 0.9) _rd.set(0, 0, 1);
            _re.crossVectors(_rc, _rd).normalize();
            _rd.crossVectors(_re, _rc);
            for (const e of [_re, _rd])
              for (const sg of [-1, 1]) {
                const A = c.wa.clone().addScaledVector(e, sg * c.r),
                  B = c.wb.clone().addScaledVector(e, sg * c.r);
                L(A, B, cr, cg, cb);
              }
            for (const P0 of [c.wa, c.wb])
              for (let a = 0; a < 8; a++) {
                const a0 = (a / 8) * 6.283,
                  a1 = ((a + 1) / 8) * 6.283,
                  A = P0.clone()
                    .addScaledVector(_re, Math.cos(a0) * c.r)
                    .addScaledVector(_rd, Math.sin(a0) * c.r),
                  B = P0.clone()
                    .addScaledVector(_re, Math.cos(a1) * c.r)
                    .addScaledVector(_rd, Math.sin(a1) * c.r);
                L(A, B, cr, cg, cb);
              }
          }
        }
    if (R.rp0) {
      const o = R.rp0,
        yb = o.y;
      for (const [hy, rr] of [
        [0.02, CONE.r0],
        [CONE.h, CONE.r1],
      ])
        for (let a = 0; a < 12; a++) {
          const a0 = (a / 12) * 6.283,
            a1 = ((a + 1) / 12) * 6.283;
          _rc.set(o.x + Math.cos(a0) * rr, yb + hy, o.z + Math.sin(a0) * rr);
          _rd.set(o.x + Math.cos(a1) * rr, yb + hy, o.z + Math.sin(a1) * rr);
          L(_rc, _rd, 1, 0.55, 0.1);
        }
      for (let a = 0; a < 4; a++) {
        const an = (a / 4) * 6.283;
        _rc.set(o.x + Math.cos(an) * CONE.r0, yb + 0.02, o.z + Math.sin(an) * CONE.r0);
        _rd.set(o.x + Math.cos(an) * CONE.r1, yb + CONE.h, o.z + Math.sin(an) * CONE.r1);
        L(_rc, _rd, 1, 0.55, 0.1);
      }
    } // collider principal (cone laranja)
    for (let i = k; i < pa.length; i++) pa[i] = 0;
    D.ls.geometry.attributes.position.needsUpdate = D.ls.geometry.attributes.color.needsUpdate = true;
    D.ls.geometry.setDrawRange(0, k / 3);
    const tp = D.pts.geometry.attributes.position.array;
    R.ps.forEach((p, i) => {
      tp[i * 3] = p.tW.x;
      tp[i * 3 + 1] = p.tW.y;
      tp[i * 3 + 2] = p.tW.z;
    });
    D.pts.geometry.attributes.position.needsUpdate = true;
    D.pts.visible = R.kW[0] > 0;
    const hk = R.hk;
    D.el.textContent =
      `FÍSICA DO CORPO  [F3 debug · F4 câmera de fora]
cone laranja = collider do jogo (só ele bloqueia)
ciano = partes do corpo (só consulta) · vermelho = encostando\nestado   ${R.st.toUpperCase()}  (${R.t.toFixed(2)} s)${R.st === "instavel" ? "  força " + ((R.sev * 100) | 0) + "%" : ""}\ninclin.  ${(R.tilt * 57.3).toFixed(0)}°\nimpacto  ${R.imp.toFixed(2)} m/s  (pico ${R.impMax.toFixed(2)})\napoio    pés ${R.gF}/2 · tronco ${R.gB ? "sim" : "não"}\nmãos     ${R.reach.map((v) => (v > 0.05 ? "encostando" : "livre")).join(" · ")}\ncabeça   vira ${(hk.y * 57.3).toFixed(0)}° · tomba ${(hk.r * 57.3).toFixed(0)}° · trás ${(hk.p * 57.3).toFixed(0)}°\nvel.     ${R.sp.toFixed(2)} m/s (rel. raiz)\npassos   ${R.steps}×${(1000 / 120).toFixed(1)} ms · contatos ${R.cts.length / 6} · elfos perto ${R.others.length}\ncontatos ${
        BODYQ.contatos(R)
          .map((c) => c.parte)
          .join(", ") || "nenhum"
      }\n` +
      R.ev
        .slice(-3)
        .map((e) => `  ${e[0]}  ${e[1]} ${e[2]} (${e[3]})`)
        .join("\n") +
      "\n" +
      R.log
        .slice(-4)
        .map((l) => `  ${l[0].toFixed(1)}  → ${l[1]}`)
        .join("\n");
  }
  function dbgHide() {
    if (DBG) {
      DBG.g.visible = false;
      DBG.el.style.display = "none";
    }
  }
  // espelho: câmera de frente pro elfo, desenhada num canto da tela
  let dollOn = true;
  // ---------- estado ----------
  const G = {
    night: 1,
    quota: 300,
    bank: 0,
    total: 0,
    haul: 0,
    min: 19 * 60,
    state: "menu",
    paused: false,
    busy: false,
    term: false,
    tab: 0,
    nextRes: 0,
    dogs: [],
    seen: {},
  };
  const P = {
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    bob: 0,
    stam: 100,
    tired: false,
    hp: 100,
    hurtT: -9,
    crouch: false,
    hidden: null,
    where: -1,
    flash: true,
    inv: [null, null, null, null],
    sel: 0,
    look: null,
    noise: 0,
  };
  const tmp = new THREE.Vector3(),
    tmp2 = new THREE.Vector3(),
    ray = new THREE.Raycaster(),
    center = new THREE.Vector2(0, 0);
  let held = null,
    scanList = [],
    scanUntil = 0,
    scanCd = 0,
    msgT = 0;
  function toast(t) {
    $("msg").textContent = t;
    $("msg").style.opacity = 1;
    msgT = performance.now() / 1000 + 3.4;
  }
  const weight = () => P.inv.reduce((s, i) => s + (i ? i.weight : 0), 0);
  function drawInv() {
    $("inv").innerHTML = P.inv
      .map(
        (it, i) =>
          `<div class="slot${i === P.sel ? " sel" : ""}">${it ? `<span>${it.name}</span>` : `<span style="opacity:.5">${i + 1}</span>`}</div>`,
      )
      .join("");
    $("wt").textContent = weight().toFixed(1) + " kg";
    if (held) {
      cam.remove(held);
      held = null;
    }
    const it = P.inv[P.sel];
  }
  const hhmm = (m) => {
    m = Math.floor(m) % 1440;
    return String((m / 60) | 0).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  };
  function hud(now) {
    $("clock").textContent = hhmm(G.min);
    $("night").textContent =
      `Noite ${G.night} de 3 · ${P.where < 0 ? "Vizinhança" : "Casa " + (P.where + 1) + " · " + roomName()}`;
    $("quota").textContent = `${G.bank} / ${G.quota}`;
    $("hp").firstChild.style.width = P.hp + "%";
    $("sta").firstChild.style.width = P.stam + "%";
    $("sta").firstChild.style.background = P.tired ? "#d42a3c" : "#7fe0b0";
    $("stance").textContent = P.hidden ? "Escondido" : P.crouch ? "Engatinhando (silencioso)" : "De pé";
    const tg = P.where < 0 ? TRAILER.door : interiors[P.where].exit,
      dx = tg.x - P.x,
      dz = tg.z - P.z,
      fx = -Math.sin(P.yaw),
      fz = -Math.cos(P.yaw),
      rx = Math.cos(P.yaw),
      rz = -Math.sin(P.yaw);
    $("arrow").style.transform = `rotate(${Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz)}rad)`;
    $("cdist").textContent = inTrailer()
      ? "Na caçamba"
      : `${P.where < 0 ? "Caçamba" : "Saída"} ${Math.round(Math.hypot(dx, dz))} m`;
    if (msgT && now > msgT) {
      $("msg").style.opacity = 0;
      msgT = 0;
    }
  }
  function roomName() {
    const r = ROOM[cellOf(P.x, P.z)];
    return r >= 0 ? rooms[r].name : "Corredor";
  }
  // céu: entardecer → noite → amanhecer
  const KF = [
    [19, 0x3a2c6a, 0xff7a50, 0.55, 0xffa070, 0.7],
    [20, 0x1f1c48, 0xb04a68, 0.45, 0xc07090, 0.4],
    [21.5, 0x0a0d24, 0x2a2246, 0.33, 0x7080b0, 0.22],
    [28, 0x0a0d24, 0x2a2246, 0.33, 0x7080b0, 0.22],
    [29.2, 0x1c2450, 0x7a5a80, 0.42, 0xa090b0, 0.32],
    [30, 0x4a5a90, 0xffb080, 0.6, 0xffc090, 0.65],
  ];
  const cA = new THREE.Color();
  function env() {
    const h = G.min / 60;
    let i = 0;
    while (i < KF.length - 2 && h > KF[i + 1][0]) i++;
    const a = KF[i],
      b = KF[i + 1],
      t = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0])));
    const inside = P.where >= 0 && G.state !== "menu";
    sky.visible = !inside;
    sky.position.copy(cam.position);
    if (inside) {
      scene.background.setHex(0x050304);
      scene.fog.color.setHex(0x050304);
      scene.fog.near = 1.5;
      scene.fog.far = 15;
      amb.intensity = 0.2;
      sun.intensity = 0;
      return;
    }
    skyMat.uniforms.top.value.setHex(a[1]).lerp(cA.setHex(b[1]), t);
    skyMat.uniforms.bot.value.setHex(a[2]).lerp(cA.setHex(b[2]), t);
    scene.fog.color.copy(skyMat.uniforms.bot.value).multiplyScalar(0.7);
    scene.fog.near = 6;
    scene.fog.far = 48;
    amb.intensity = lerp(a[3], b[3], t);
    amb.color.setHex(0x8090c0);
    sun.color.setHex(a[4]).lerp(cA.setHex(b[4]), t);
    sun.intensity = lerp(a[5], b[5], t);
    starMat.opacity = Math.max(0, Math.min(1, (h - 20) / 1.5)) * Math.max(0, Math.min(1, (29.4 - h) / 1.2));
  }
  // ---------- computador da caçamba ----------
  const BEAST = [
    [
      "res",
      "Morador",
      "Pai ou mãe de pijama, uns 1,80 m, com um rolo de macarrão. Acorda no meio da noite e anda pela própria casa.",
      "Enxerga só pra frente, num cone. Agachado, só te nota de muito perto. Ouve quem corre e vai checar o barulho. Nunca sai de casa.",
      "Pancada: tira 34 de vida.",
      "Passe por trás dele agachado. Se for visto, saia pela porta da frente ou entre num armário de quarto.",
    ],
    [
      "dog",
      "Cachorro",
      "Vira-lata velho e quase cego que fica solto na rua.",
      "Caça pelo som: ouve corrida de longe, passos de perto e nada quando você está agachado. Vai até onde ouviu, fareja e desiste. Não entra nas casas nem na caçamba.",
      "Mordida: tira 40 de vida.",
      "Ouviu o latido? Pare, agache e espere ele passar.",
    ],
  ];
  function termHTML() {
    const t = G.tab;
    $("tabs").innerHTML = ["VISÃO GERAL", "CONTROLES", "BESTIÁRIO"]
      .map((n, i) => `<button class="${i === t ? "on" : ""}" data-t="${i}">[${i + 1}] ${n}</button>`)
      .join("");
    const left = Math.max(0, G.quota - G.bank),
      carry = P.inv.filter(Boolean).length;
    $("tbody").innerHTML =
      t === 0
        ? `<p>JACK-OS v0.3 · TERMINAL DA CAÇAMBA</p><p>&gt; Mensagem do chefe: "Toda casa com a <span class="k">luz da varanda acesa</span> está destrancada. Lá dentro é maior do que parece. Tragam presentes. Muitos."</p>
 <table><tr><td>Noite</td><td class="k">${G.night} de 3</td></tr><tr><td>Hora</td><td class="k">${hhmm(G.min)} · a caçamba parte às 06:00</td></tr><tr><td>Cota</td><td class="k">${G.bank} / ${G.quota} (faltam ${left})</td></tr><tr><td>Guardado hoje</td><td class="k">${G.haul}</td></tr><tr><td>Nos bolsos</td><td class="k">${carry} presente${carry === 1 ? "" : "s"}, ${weight().toFixed(1)} kg</td></tr></table>
 <p>&gt; O scanner [R] só alcança uns 8 metros. Cômodos com algum presente brilham de leve por um instante, mas ele não diz quantos nem onde. Pra saber o valor, olhe pro presente e use o scanner.</p><p>&gt; Quanto mais peso nos bolsos, mais rápido o fôlego acaba.</p><p>&gt; Morreu? O que estava no bolso fica pra trás. O que já está na caçamba é do Jack.</p>`
        : t === 1
          ? `<table>${[
              ["W A S D", "andar"],
              ["Mouse / ← →", "olhar (clique no jogo pra travar o mouse)"],
              ["Shift", "correr (faz barulho)"],
              ["C", "engatinhar / levantar (silencioso)"],
              ["E", "pegar, abrir porta, armário, computador, guardar na caçamba"],
              ["Q", "largar o presente do bolso selecionado"],
              ["1 a 4 / roda", "trocar de bolso"],
              [
                "R",
                "scanner de perto: cômodos com presente brilham; olhando pra um presente, mostra o valor",
              ],
              ["F", "lanterna"],
              ["T", "partir (dentro da caçamba)"],
              ["Espaço", "pular"],
              ["X", "se jogar no chão (ragdoll)"],
              ["F3", "debug da física do corpo"],
              ["F4", "câmera de fora (debug)"],
              ["G", "dançar"],
              ["H", "apontar"],
              ["M", "mostrar / esconder o boneco do elfo"],
              ["O", "configurar o microfone"],
              ["V", "falar (no modo apertar pra falar)"],
            ]
              .map(([a, b]) => `<tr><td class="k">${a}</td><td>${b}</td></tr>`)
              .join("")}</table>`
          : BEAST.map(([k, n, d, b, dm, tip]) =>
              G.seen[k]
                ? `<p class="k">■ ${n.toUpperCase()}</p><p>${d}</p><p>Comportamento: ${b}</p><p>${dm}</p><p>Dica: ${tip}</p>`
                : `<p class="lock">■ ??? · ainda não avistado</p>`,
            ).join("<br>");
    for (const b of $("tabs").querySelectorAll("button"))
      b.onclick = () => {
        G.tab = +b.dataset.t;
        termHTML();
      };
  }
  function openTerm() {
    G.term = true;
    for (const k in keys) keys[k] = false;
    unlock();
    termHTML();
    $("term").classList.remove("hide");
    beep(880, 0.06, "square", 0.05);
    beep(1320, 0.06, "square", 0.05);
  }
  function closeTerm() {
    G.term = false;
    $("term").classList.add("hide");
    lock();
  }
  // ---------- fluxo ----------
  const SCHED = [
    { res: [21 * 60, 70], dogs: [21 * 60 + 45] },
    { res: [20 * 60 + 20, 55], dogs: [20 * 60 + 50] },
    { res: [19 * 60 + 50, 40], dogs: [20 * 60 + 20, 23 * 60] },
  ];
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  function mulberry(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function reachIn(area, far) {
    const rs = rooms.filter((r) => r.area === area && r.kind !== "hall");
    for (let t = 0; t < 300; t++) {
      const r = pick(rs),
        a = r.x + RI(r.w),
        b = r.z + RI(r.d);
      if (T(a, b) === 3 && REACH[a * H + b]) {
        const x = (a + 0.5) * C,
          z = (b + 0.5) * C;
        if (!blocked(x, z, 0.22, { 3: 1 }) && (!far || far(x, z))) return [x, z];
      }
    }
    return null;
  }
  function spawnResident() {
    const opts = interiors.filter((I) => I.resN < 3);
    if (!opts.length) return;
    const I = pick(opts);
    const TG = targets();
    const p = reachIn(I.i, (x, z) => !TG.some((q) => q.where === I.i && Math.hypot(x - q.x, z - q.z) < 10));
    if (!p) return;
    I.resN++;
    addMon("res", I.i, p[0], p[1]);
  }
  function spawnDog() {
    let x, z;
    for (let t = 0; t < 50; t++) {
      x = P.x < 30 ? rnd(44, 56) : rnd(12, 20);
      z = rnd(18.6, 23.4);
      if (!blocked(x, z, 0.3, { 0: 1 })) break;
    }
    addMon("dog", -1, x, z);
    const [v, p] = spatial(x, 21, 70);
    beep(520, 1.2, "sine", 0.06 + 0.1 * v, p, 0.6);
  }
  const SPAWNS = [
    [5.0, 21],
    [6.1, 20.5],
    [6.1, 21.5],
    [7.0, 21],
  ];
  function startNight(seed) {
    ac();
    if (typeof seed !== "number") seed = Math.floor(Math.random() * 1e9);
    G.state = "play";
    G.paused = false;
    G.haul = 0;
    G.min = 19 * 60;
    presents = [];
    mons = [];
    glows = [];
    items = new Map();
    itemN = 0;
    monN = 0;
    P.reveal = null;
    const R0 = Math.random;
    Math.random = mulberry(seed);
    build();
    for (const I of interiors) seedPresents(I, 5 + RI(3));
    Math.random = R0;
    const S = SCHED[Math.min(2, G.night - 1)];
    G.nextRes = S.res[0];
    G.resGap = S.res[1];
    G.dogs = S.dogs.slice();
    const idx = Math.max(
        0,
        NET.roster.findIndex((r) => r.id === NET.me),
      ),
      sp = SPAWNS[idx % 4];
    Object.assign(P, {
      x: sp[0],
      z: sp[1],
      yaw: Math.PI / 2,
      pitch: 0,
      bodyYaw: Math.PI / 2,
      stam: 100,
      tired: false,
      hp: 100,
      hurtT: -9,
      crouch: false,
      hidden: null,
      where: -1,
      flash: true,
      inv: [null, null, null, null],
      sel: 0,
      dead: false,
      pending: -1,
    });
    for (const r of remotes.values()) {
      r.st = null;
      r.E.root.visible = false;
      r.E.rag = null;
    }
    ELF.rag = DOLL.rag = null;
    P.ragUntil = 0;
    RIG.lr = null;
    RIG.st = "normal";
    RIG.t = 0;
    RIG.failed = false;
    RIG.camW = 0;
    RIG.coR = false;
    P.jy = P.jv = 0;
    $("game").classList.remove("menu");
    ov.classList.add("hide");
    $("menu").classList.add("hide");
    $("hide").style.display = "none";
    $("hint").textContent = "";
    drawInv();
    drawRoster();
    lock();
    toast(
      NET.on && !MIC.on
        ? "Aperte O e ligue o microfone pra falar com a equipe."
        : G.night === 1
          ? "Antes de sair, use o computador da caçamba [E]."
          : `Noite ${G.night}. Casas novas, moradores mais espertos.`,
    );
    if (NET.on) connectVoice();
  }
  function lock() {
    try {
      const p = cv.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }
  function unlock() {
    try {
      if (document.pointerLockElement) document.exitPointerLock();
    } catch (e) {}
  }
  function screen(html, label, fn) {
    ov.innerHTML = `<div class="card">${html}${label ? `<div class="row"><button class="btn" id="go">${label}</button></div>` : ""}</div>`;
    ov.classList.remove("hide");
    if (label) {
      $("go").onclick = fn;
      $("go").focus();
    }
  }
  function chime() {
    [660, 880, 1320].forEach((f, i) => setTimeout(() => beep(f, 0.15, "triangle", 0.12), i * 90));
  }
  function deposit() {
    const its = P.inv.filter(Boolean);
    if (!its.length) return;
    P.inv = [null, null, null, null];
    drawInv();
    if (!NET.on) {
      const s = its.reduce((a, b) => a + b.value, 0);
      G.bank += s;
      G.haul += s;
      G.total += s;
      toast(
        `${its.length} presente${its.length > 1 ? "s" : ""} guardado${its.length > 1 ? "s" : ""}: +${s} pro Jack!`,
      );
      chime();
      return;
    }
    const ids = its.map((i) => i.id);
    if (NET.host) hostDeposit(ids, "host");
    else send({ t: "deposit", ids });
  }
  function die(cause) {
    beep(300, 0.9, "sawtooth", 0.25, 0, 0.2);
    if (!NET.on) {
      P.inv = [null, null, null, null];
      drawInv();
      return finish(
        `<h2 class="dead">Você foi pego!</h2><p>${cause}</p><p>Os presentes que estavam nos seus bolsos ficaram pra trás.</p>`,
      );
    }
    // multiplayer: larga os presentes no chão, vira espectador
    for (const it of P.inv)
      if (it) {
        const x = P.x + rnd(-0.4, 0.4),
          z = P.z + rnd(-0.4, 0.4);
        place(it, x, z, 0, P.where);
        netDrop(it, x, z, 0, P.where);
      }
    P.inv = [null, null, null, null];
    drawInv();
    P.dead = true;
    P.deathX = P.x;
    P.deathZ = P.z;
    P.deathW = P.where;
    P.hidden = null;
    $("hide").style.display = "none";
    ELF.root.position.set(P.x, 0, P.z);
    if (RIG.st !== "caindo" && RIG.st !== "ragdoll")
      rigFall(Math.random() - 0.5, Math.random() - 0.5, 2.5, Infinity, performance.now() / 1000);
    else RIG.ragMin = Infinity;
    toast("Você foi pego! Agora só pode assistir.");
    sendState(true);
    if (NET.host) checkAllDead();
  }
  function finish(head) {
    G.state = "between";
    G.term = false;
    $("term").classList.add("hide");
    unlock();
    $("hide").style.display = "none";
    const n = G.night;
    G.night++;
    let body = head + `<p>Guardado nesta noite: <span class="num">${G.haul}</span></p>`;
    if (G.night > 3) {
      if (G.bank >= G.quota)
        screen(
          body +
            `<p>Jack O'Lantern conta os presentes e sorri com todos os dentes tortos. <b>Cota batida!</b></p><p>Total roubado: ${G.total}. (Próximos mapas ainda não existem.)</p>`,
          "Jogar de novo",
          reset,
        );
      else
        screen(
          body +
            `<p>Prazo encerrado. Faltaram <span class="num">${G.quota - G.bank}</span> pra cota.</p><p>Jack te transforma em enfeite de varanda.</p>`,
          "Começar de novo",
          reset,
        );
    } else
      screen(
        body +
          `<p>Cota do Jack: <span class="num">${G.bank} / ${G.quota}</span> · faltam ${3 - n} noite${3 - n > 1 ? "s" : ""}.</p><p class="small">A próxima noite traz casas novas e moradores acordando mais cedo.</p>`,
        "Próxima noite",
        startNight,
      );
  }
  function reset() {
    Object.assign(G, { night: 1, bank: 0, total: 0 });
    startNight();
  }
  function leave(dawn) {
    beep(220, 0.5, "triangle", 0.15, 0, 2);
    finish(
      `<h2>${dawn ? "O dia raiou" : "Partindo!"}</h2><p>O trenó arranca puxando a caçamba${dawn ? " com o céu já clareando" : ""}, antes que alguém acenda a luz da varanda.</p>`,
    );
  }
  function ragMe(dx, dz, dur, force) {
    const now = performance.now() / 1000;
    startRag(ELF, dx, dz, dur, now, force);
    startRag(DOLL, dx, dz, dur, now, force);
    P.ragN = (P.ragN || 0) + 1;
    P.ragD = [+dx.toFixed(2), +dz.toFixed(2), isFinite(dur) ? dur : -1, force || 1];
    P.ragUntil = now + (isFinite(dur) ? dur + 0.6 : 1e9);
  }
  function applyHurt(dmg, type, mx, mz, now) {
    if (P.dead) return;
    P.hp -= dmg;
    P.hurtT = now;
    P.hurtN = (P.hurtN || 0) + 1;
    $("hurt").style.opacity = 0.55;
    setTimeout(() => ($("hurt").style.opacity = 0), 120);
    beep(160, 0.25, "sawtooth", 0.2, 0, 0.5);
    if (type === "dog") bark(1, 0);
    const dx = P.x - mx,
      dz = P.z - mz;
    rigFall(dx, dz, 4, 0.75, now);
    if (P.hp <= 0)
      die(
        type === "dog"
          ? "O cachorro te derrubou na calçada e não largou sua touca."
          : 'O morador te pegou pela orelha. "LADRÃO!"',
      );
    else toast(type === "dog" ? "Mordida! Fique quieto e saia de perto." : "Pancada! Corra ou se esconda.");
  }
  function hurt(m, now) {
    m.cd = 1.8;
    m.wait = 1.3;
    applyHurt(m.k.dmg, m.type, m.x, m.z, now);
  }
  // ---------- rede (PeerJS, anfitrião + até 3 convidados) ----------
  const NET = {
    on: false,
    host: false,
    peer: null,
    conns: new Map(),
    hostConn: null,
    me: "solo",
    name: "",
    code: "",
    roster: [],
    sendT: 0,
    monT: 0,
    timeT: 0,
  };
  const remotes = new Map();
  let items = new Map(),
    itemN = 0,
    monN = 0;
  try {
    NET.name = localStorage.getItem("elfos-nome") || "";
  } catch (e) {}
  if (!NET.name) NET.name = "Elfo" + (100 + RI(900));
  function send(msg, except) {
    const s = JSON.stringify(msg);
    if (NET.host) {
      for (const [id, c] of NET.conns) if (id !== except && c.open) c.send(s);
    } else if (NET.hostConn && NET.hostConn.open) NET.hostConn.send(s);
  }
  function sendTo(id, msg) {
    const c = NET.conns.get(id);
    if (c && c.open) c.send(JSON.stringify(msg));
  }
  const nameOf = (id) => (NET.roster.find((r) => r.id === id) || {}).name || "Alguém";
  function menuMsg(t) {
    $("mstat").textContent = t;
  }
  function genCode() {
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 5; i++) s += A[RI(A.length)];
    return s;
  }
  function netReady() {
    if (!window.Peer) {
      menuMsg("Não consegui carregar a biblioteca de rede. Precisa de internet.");
      return false;
    }
    return true;
  }
  function hostGame() {
    if (!netReady()) return;
    NET.code = genCode();
    menuMsg("Criando partida…");
    const peer = new Peer("elfos-dem-" + NET.code);
    NET.peer = peer;
    peer.on("open", () => {
      NET.on = true;
      NET.host = true;
      NET.me = "host";
      NET.roster = [{ id: "host", name: NET.name }];
      showLobby();
    });
    peer.on("call", answerCall);
    peer.on("connection", (c) => {
      c.on("data", (d) => {
        try {
          onHostData(c, JSON.parse(d));
        } catch (e) {}
      });
      c.on("close", () => dropPeer(c.peer));
      c.on("error", () => dropPeer(c.peer));
    });
    peer.on("error", (e) => {
      if (e.type === "unavailable-id") {
        peer.destroy();
        hostGame();
      } else menuMsg("Erro de rede: " + e.type);
    });
    peer.on("disconnected", () => {
      try {
        peer.reconnect();
      } catch (e) {}
    });
  }
  function joinGame() {
    if (!netReady()) return;
    const code = $("mcode")
      .value.trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    if (code.length < 4) return menuMsg("Digite o código da partida.");
    menuMsg("Conectando…");
    const peer = new Peer();
    NET.peer = peer;
    let ok = false;
    setTimeout(() => {
      if (!ok) menuMsg("Não consegui conectar. Confira o código ou a internet.");
    }, 12000);
    peer.on("call", answerCall);
    peer.on("open", (id) => {
      NET.me = id;
      const c = peer.connect("elfos-dem-" + code, { reliable: true });
      NET.hostConn = c;
      c.on("open", () => {
        ok = true;
        c.send(JSON.stringify({ t: "hello", name: NET.name }));
      });
      c.on("data", (d) => {
        try {
          onClientData(JSON.parse(d));
        } catch (e) {}
      });
      c.on("close", hostGone);
    });
    peer.on("error", (e) =>
      menuMsg(e.type === "peer-unavailable" ? "Código não encontrado." : "Erro de rede: " + e.type),
    );
  }
  // ---------- voz por proximidade (WebRTC direto entre os elfos) ----------
  const VOICE = { calls: new Map(), out: null, gate: null, vol: 1, hold: 0, t: 0 };
  try {
    const v = parseFloat(localStorage.getItem("elfos-vozvol"));
    if (v >= 0) VOICE.vol = v;
  } catch (e) {}
  function voiceOut() {
    ac();
    if (!VOICE.out && AC) {
      VOICE.out = AC.createMediaStreamDestination();
      VOICE.gate = AC.createGain();
      VOICE.gate.gain.value = 0;
      VOICE.gate.connect(VOICE.out);
      VOICE.delay = AC.createDelay(0.5);
      VOICE.delay.delayTime.value = 0.15;
      VOICE.delay.connect(VOICE.gate);
    }
    return VOICE.out;
  }
  function voiceGate() {
    if (!VOICE.gate) return;
    const now = performance.now() / 1000;
    let open = false;
    if (MIC.on) {
      if (MIC.mode === "ptt") {
        if (MIC.ptt) VOICE.hold = now + 0.25;
      } else if (MIC.raw > MIC.thr * 0.6) VOICE.hold = now + 0.7;
      open = now < VOICE.hold;
    }
    VOICE.gate.gain.setTargetAtTime(open ? 1 : 0, AC.currentTime, open ? 0.004 : 0.08);
  }
  const pidOf = (rid) => (rid === "host" ? "elfos-dem-" + NET.code : rid),
    ridOf = (pid) => (pid === "elfos-dem-" + NET.code ? "host" : pid);
  function makeIR(rt60, pre, early) {
    const r = AC.sampleRate,
      len = Math.floor(r * (rt60 + pre)),
      b = AC.createBuffer(2, len, r);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      const p0 = Math.floor(r * pre);
      for (let i = p0; i < len; i++) {
        const t = (i - p0) / r;
        d[i] = (Math.random() * 2 - 1) * Math.exp((-6.9 * t) / rt60) * 0.35;
      }
      for (const [ms, a] of early) {
        const k = Math.floor((r * (ms + c * 1.7)) / 1000);
        if (k < len) d[k] += a * (c ? 0.9 : 1);
      }
    }
    return b;
  }
  function voiceBus() {
    if (VOICE.rev) return;
    VOICE.rev = AC.createConvolver();
    VOICE.hp = AC.createBiquadFilter();
    VOICE.hp.type = "highpass";
    VOICE.hp.frequency.value = 250;
    VOICE.revOut = AC.createGain();
    VOICE.revOut.gain.value = 1;
    VOICE.rev.connect(VOICE.hp);
    VOICE.hp.connect(VOICE.revOut);
    VOICE.revOut.connect(AC.destination);
    VOICE.env = "";
  }
  function setupCall(pid, call) {
    const v = { call, pid };
    VOICE.calls.set(pid, v);
    call.on("stream", (st) => {
      if (v.g) return;
      try {
        const a = new Audio();
        a.srcObject = st;
        a.muted = true;
        a.play().catch(() => {});
        v.audio = a;
        const src = AC.createMediaStreamSource(st);
        voiceBus();
        v.lp = AC.createBiquadFilter();
        v.lp.type = "lowpass";
        v.lp.frequency.value = 18000;
        v.lp.Q.value = 0.4;
        v.pn = AC.createPanner();
        v.pn.panningModel = "HRTF";
        v.pn.distanceModel = "inverse";
        v.pn.refDistance = 1.6;
        v.pn.rolloffFactor = 1.3;
        v.pn.maxDistance = 60;
        v.g = AC.createGain();
        v.g.gain.value = 0;
        v.send = AC.createGain();
        v.send.gain.value = 0;
        src.connect(v.lp);
        v.lp.connect(v.pn);
        v.pn.connect(v.g);
        v.g.connect(AC.destination);
        v.g.connect(v.send);
        v.send.connect(VOICE.rev);
        v.src = src;
      } catch (e) {}
    });
    const gone = () => {
      if (VOICE.calls.get(pid) === v) VOICE.calls.delete(pid);
      try {
        v.g && v.g.disconnect();
      } catch (e) {}
    };
    call.on("close", gone);
    call.on("error", gone);
  }
  function answerCall(call) {
    const out = voiceOut();
    if (!out) return;
    call.answer(out.stream);
    setupCall(call.peer, call);
  }
  function connectVoice() {
    if (!NET.on || !NET.peer || !NET.peer.id) return;
    const out = voiceOut();
    if (!out) return;
    const me = NET.peer.id;
    for (const r of NET.roster) {
      const pid = pidOf(r.id);
      if (pid === me || VOICE.calls.has(pid)) continue;
      if (me < pid) {
        try {
          const c = NET.peer.call(pid, out.stream);
          if (c) setupCall(pid, c);
        } catch (e) {}
      }
    }
  }
  const VCFG = {
    range: 22,
    shoutRange: 18,
    airNear: 18000,
    airFar: 6000,
    wallCut: 1400,
    wallGain: 0.45,
    sendOut: 0.035,
    sendIn: 0.07,
  };
  function setListener() {
    const L = AC.listener,
      T0 = AC.currentTime;
    cam.getWorldDirection(tmp);
    const p = cam.position;
    if (L.positionX) {
      L.positionX.setTargetAtTime(p.x, T0, 0.03);
      L.positionY.setTargetAtTime(p.y, T0, 0.03);
      L.positionZ.setTargetAtTime(p.z, T0, 0.03);
      L.forwardX.setTargetAtTime(tmp.x, T0, 0.03);
      L.forwardY.setTargetAtTime(tmp.y, T0, 0.03);
      L.forwardZ.setTargetAtTime(tmp.z, T0, 0.03);
      L.upX.value = 0;
      L.upY.value = 1;
      L.upZ.value = 0;
    } else {
      L.setPosition(p.x, p.y, p.z);
      L.setOrientation(tmp.x, tmp.y, tmp.z, 0, 1, 0);
    }
  }
  function voiceMix(dt) {
    if (!NET.on || !AC) return;
    VOICE.t -= dt;
    if (VOICE.t <= 0) {
      VOICE.t = 3;
      connectVoice();
    }
    if (VOICE.rev) {
      const env = G.state === "play" && P.where >= 0 ? "in" : "out";
      if (env !== VOICE.env) {
        VOICE.env = env;
        VOICE.rev.buffer =
          env === "in"
            ? makeIR(0.32, 0.004, [
                [7, 0.25],
                [13, 0.18],
                [21, 0.12],
              ])
            : makeIR(0.45, 0.012, [
                [24, 0.12],
                [41, 0.08],
              ]);
      }
    }
    const T0 = AC.currentTime,
      play = G.state === "play";
    setListener();
    for (const v of VOICE.calls.values()) {
      if (!v.g) continue;
      const r = remotes.get(ridOf(v.pid));
      let gain = 1,
        cut = VCFG.airNear,
        send = 0,
        x = 0,
        y = 0,
        z = 0,
        flat = true;
      if (play && r && r.st) {
        const s = r.st;
        flat = false;
        x = r.x;
        y = 1;
        z = r.z;
        if (s.d) {
          gain = P.dead ? 0.8 : 0;
          flat = P.dead;
        } else if (s.w !== P.where) gain = 0;
        else {
          const d = Math.hypot(r.x - P.x, r.z - P.z);
          r.shR =
            (r.shR || 0) + ((s.sh || 0) - (r.shR || 0)) * Math.min(1, dt * (s.sh > (r.shR || 0) ? 15 : 2));
          const R = VCFG.range + VCFG.shoutRange * r.shR,
            k = Math.min(1, d / R);
          gain = 1 - Math.max(0, Math.min(1, (k - 0.7) / 0.3)); // só um fade suave no limite; a queda real é do PannerNode
          cut = VCFG.airNear * Math.pow(VCFG.airFar / VCFG.airNear, k); // ar tira um pouco dos agudos de longe
          if (!los(P.x, P.z, r.x, r.z)) {
            cut = Math.min(cut, VCFG.wallCut);
            gain *= VCFG.wallGain;
          }
          send = (P.where >= 0 ? VCFG.sendIn : VCFG.sendOut) * (0.6 + 0.8 * k);
        }
      }
      if (flat) {
        x = cam.position.x + tmp.x;
        y = cam.position.y + tmp.y;
        z = cam.position.z + tmp.z;
      }
      v.pn.positionX
        ? (v.pn.positionX.setTargetAtTime(x, T0, 0.05),
          v.pn.positionY.setTargetAtTime(y, T0, 0.05),
          v.pn.positionZ.setTargetAtTime(z, T0, 0.05))
        : v.pn.setPosition(x, y, z);
      v.g.gain.setTargetAtTime(gain * VOICE.vol, T0, 0.08);
      v.send.gain.setTargetAtTime(send, T0, 0.12);
      v.lp.frequency.setTargetAtTime(Math.max(400, cut), T0, 0.12);
    }
  }
  function hostGone() {
    if (!NET.on) return;
    NET.on = false;
    unlock();
    G.state = "between";
    screen(
      '<h2 class="dead">Conexão perdida</h2><p>O anfitrião saiu ou a conexão caiu.</p>',
      "Voltar ao menu",
      () => location.reload(),
    );
  }
  function dropPeer(id) {
    if (!NET.conns.has(id)) return;
    NET.conns.delete(id);
    NET.roster = NET.roster.filter((r) => r.id !== id);
    const r = remotes.get(id);
    if (r) {
      scene.remove(r.E.root);
      RIGS.delete(r.rig);
      remotes.delete(id);
    }
    send({ t: "roster", roster: NET.roster });
    drawLobby();
    drawRoster();
    if (G.state === "play") {
      toast(nameOf(id) + " saiu da partida");
      checkAllDead();
    }
  }
  function onHostData(c, d) {
    const id = c.peer;
    if (d.t === "hello") {
      if (NET.roster.length >= 4) {
        c.send(JSON.stringify({ t: "nope", why: "A partida está cheia (4 elfos)." }));
        return;
      }
      if (G.state === "play") {
        c.send(JSON.stringify({ t: "nope", why: "A noite já começou. Tente de novo quando ela acabar." }));
        return;
      }
      NET.conns.set(id, c);
      NET.roster.push({ id, name: String(d.name || "Elfo").slice(0, 16) });
      c.send(
        JSON.stringify({
          t: "welcome",
          id,
          code: NET.code,
          roster: NET.roster,
          night: G.night,
          quota: G.quota,
          bank: G.bank,
        }),
      );
      send({ t: "roster", roster: NET.roster }, id);
      drawLobby();
      drawRoster();
      return;
    }
    if (!NET.conns.has(id)) return;
    if (d.t === "st") {
      d.id = id;
      onState(id, d);
      send(d, id);
    } else if (d.t === "pickReq") hostPick(d.item, id);
    else if (d.t === "drop") {
      applyDrop(d);
      send(d, id);
    } else if (d.t === "deposit") hostDeposit(d.ids, id);
    else if (d.t === "leave") {
      if (G.state === "play") hostEnd("leave", id);
    }
  }
  function onClientData(d) {
    if (d.t === "welcome") {
      NET.on = true;
      NET.host = false;
      NET.code = d.code;
      NET.roster = d.roster;
      Object.assign(G, { night: d.night, quota: d.quota, bank: d.bank });
      showLobby();
    } else if (d.t === "nope") {
      menuMsg(d.why);
      NET.peer && NET.peer.destroy();
    } else if (d.t === "roster") {
      NET.roster = d.roster;
      for (const id of [...remotes.keys()])
        if (!d.roster.some((r) => r.id === id)) {
          scene.remove(remotes.get(id).E.root);
          RIGS.delete(remotes.get(id).rig);
          remotes.delete(id);
        }
      drawLobby();
      drawRoster();
    } else if (d.t === "night") {
      Object.assign(G, { night: d.night, quota: d.quota, bank: d.bank, total: d.total });
      startNight(d.seed);
    } else if (G.state !== "play" && d.t !== "end") return;
    else if (d.t === "st") {
      if (d.id !== NET.me) onState(d.id, d);
    } else if (d.t === "picked") applyPicked(d.item, d.by);
    else if (d.t === "drop") {
      if (d.by !== NET.me) applyDrop(d);
    } else if (d.t === "bank") applyBank(d);
    else if (d.t === "time") {
      if (Math.abs(G.min - d.min) > 0.5) G.min = d.min;
    } else if (d.t === "mons") applyMons(d.m);
    else if (d.t === "hit") {
      if (d.to === NET.me) applyHurt(d.dmg, d.type, d.x, d.z, performance.now() / 1000);
    } else if (d.t === "end") {
      if (G.state === "play") endNightMP(d.reason, d.by);
    }
  }
  function showLobby() {
    $("mmain").classList.add("hide");
    $("mlobby").classList.remove("hide");
    $("lcode").textContent = NET.code;
    $("lstart").classList.toggle("hide", !NET.host);
    $("lwait").classList.toggle("hide", NET.host);
    menuMsg("");
    drawLobby();
  }
  function drawLobby() {
    setTimeout(connectVoice, 500);
    $("lplayers").innerHTML = NET.roster
      .map(
        (r, i) =>
          `<li>${esc(r.name)}${r.id === NET.me ? ' <span class="small">(você)</span>' : ""}${i === 0 ? ' <span class="small">· anfitrião</span>' : ""}</li>`,
      )
      .join("");
  }
  function drawRoster() {
    if (!NET.on) {
      $("roster").innerHTML = "";
      return;
    }
    $("roster").innerHTML = NET.roster
      .map((r) => {
        const dead = r.id === NET.me ? P.dead : remotes.get(r.id)?.st?.d;
        const st_ = r.id === NET.me ? { v: MIC.level, sh: MIC.shout } : remotes.get(r.id)?.st || {},
          talk = st_.v > 0.05,
          yell = st_.sh > 0.3;
        return `<div class="${dead ? "dead" : ""}${talk ? " talk" : ""}">${dead ? "✕" : "●"} ${esc(r.name)}${yell ? " · gritando" : talk ? " · falando" : ""}</div>`;
      })
      .join("");
  }
  function hostStartNight() {
    const seed = Math.floor(Math.random() * 1e9);
    send({ t: "night", seed, night: G.night, quota: G.quota, bank: G.bank, total: G.total });
    startNight(seed);
  }
  // presentes em rede
  function netDrop(it, x, z, y, area) {
    if (!NET.on) return;
    const m = { t: "drop", item: it.id, x: +x.toFixed(2), z: +z.toFixed(2), y, area, by: NET.me };
    if (NET.host) send(m);
    else send(m);
  }
  function applyDrop(d) {
    const it = items.get(d.item);
    if (!it || presents.includes(it)) return;
    place(it, d.x, d.z, d.y || 0, d.area);
  }
  function hostPick(itemId, by) {
    const it = items.get(itemId);
    if (!it || !presents.includes(it)) return;
    send({ t: "picked", item: itemId, by });
    applyPicked(itemId, by);
  }
  function applyPicked(itemId, by) {
    const it = items.get(itemId);
    if (!it) return;
    const i0 = presents.indexOf(it);
    if (i0 >= 0) {
      presents.splice(i0, 1);
      level.remove(it.g);
    }
    if (by === NET.me) {
      P.pending = -1;
      let i = P.inv[P.sel] ? P.inv.indexOf(null) : P.sel;
      if (i < 0) {
        const x = P.x,
          z = P.z;
        place(it, x, z, 0, P.where);
        netDrop(it, x, z, 0, P.where);
        return;
      }
      P.inv[i] = it;
      P.sel = i;
      ELF.pick = DOLL.pick = performance.now() / 1000;
      beep(880, 0.08, "triangle", 0.1);
      drawInv();
    } else {
      const r = remotes.get(by);
      if (r) r.E.pick = performance.now() / 1000;
    }
  }
  function hostDeposit(ids, by) {
    let s = 0;
    for (const id of ids) {
      const it = items.get(id);
      if (it && !it.banked) {
        it.banked = true;
        s += it.value;
      }
    }
    if (!s) return;
    G.bank += s;
    G.haul += s;
    G.total += s;
    const m = { t: "bank", bank: G.bank, haul: G.haul, total: G.total, by, amt: s, n: ids.length };
    send(m);
    applyBank(m, true);
  }
  function applyBank(d, local) {
    Object.assign(G, { bank: d.bank, haul: d.haul, total: d.total });
    toast(
      d.by === NET.me
        ? `${d.n} presente${d.n > 1 ? "s" : ""} guardado${d.n > 1 ? "s" : ""}: +${d.amt} pro Jack!`
        : `${nameOf(d.by)} guardou +${d.amt}`,
    );
    chime();
  }
  // estado dos jogadores
  function myState() {
    const it = P.inv[P.sel];
    return {
      t: "st",
      x: +(P.dead ? P.deathX : P.x).toFixed(2),
      z: +(P.dead ? P.deathZ : P.z).toFixed(2),
      w: P.dead ? P.deathW : P.where,
      y: +P.yaw.toFixed(2),
      p: +P.pitch.toFixed(2),
      b: +(P.bodyYaw || 0).toFixed(2),
      c: P.crouch ? 1 : 0,
      mv: P.mvNow ? 1 : 0,
      r: P.runNow ? 1 : 0,
      k: it ? it.color : 0,
      h: P.hidden ? [+P.hidden.x.toFixed(2), +P.hidden.z.toFixed(2), +P.hidden.yaw.toFixed(2)] : 0,
      hu: P.hurtN || 0,
      pk: Math.round((ELF.pick || 0) * 10),
      d: P.dead ? 1 : 0,
      l: +lift.toFixed(2),
      n: +(P.noise || 0).toFixed(1),
      s: inTrailer() ? 1 : 0,
      v: +MIC.level.toFixed(2),
      rg: P.ragN || 0,
      rd: P.ragD || 0,
      ti: P.tired ? 1 : 0,
      bs: ["normal", "instavel", "caindo", "ragdoll", "recuperando"].indexOf(RIG.st),
      pn: +(P.panic || 0).toFixed(2),
      j: +(P.jy || 0).toFixed(2),
      e: P.emote === "dance" ? 1 : P.emote === "point" ? 2 : 0,
      en: P.emoteN || 0,
      sh: +MIC.shout.toFixed(2),
    };
  }
  function sendState(force) {
    const m = myState();
    if (NET.host) {
      m.id = "host";
      send(m);
    } else send(m);
  }
  function nameTag(name) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const g = c.getContext("2d");
    g.font = "600 30px Rubik,sans-serif";
    g.textAlign = "center";
    g.fillStyle = "rgba(0,0,0,.55)";
    const w = Math.min(250, g.measureText(name).width + 28);
    g.fillRect(128 - w / 2, 8, w, 46);
    g.fillStyle = "#ffe6c0";
    g.fillText(name, 128, 42);
    const t = new THREE.CanvasTexture(c);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true }));
    s.scale.set(0.9, 0.23, 1);
    s.position.y = 1.55;
    return s;
  }
  function onState(id, d) {
    let r = remotes.get(id);
    if (!r) {
      const E = makeElf();
      E.root.add(nameTag(nameOf(id)));
      scene.add(E.root);
      r = { id, E, x: d.x, z: d.z, st: null, hu: d.hu, pk: d.pk, hurtT: -9, rig: makeRig() };
      r.rig.remote = true;
      r.rig.who = nameOf(id);
      remotes.set(id, r);
    }
    const wasDead = r.st && r.st.d;
    if (!r.st) {
      r.x = d.x;
      r.z = d.z;
    }
    r.st = d;
    if (d.hu !== r.hu) {
      r.hu = d.hu;
      r.hurtT = performance.now() / 1000;
    }
    if (d.pk !== r.pk) {
      r.pk = d.pk;
      r.E.pick = performance.now() / 1000;
    }
    if (d.rg !== r.rg && d.rd) {
      r.rg = d.rg;
      rigImpulse(r.rig, d.rd[0], d.rd[1], Math.max(1.5, (d.rd[3] || 1) * 3.5));
      r.rig.fd = [d.rd[0], d.rd[1]];
    }
    {
      const st = d.d
        ? "ragdoll"
        : ["normal", "instavel", "caindo", "ragdoll", "recuperando"][d.bs | 0] || "normal";
      if (st !== r.rig.st) {
        r.rig.st = st;
        r.rig.t = 0;
      }
    }
    if (d.en !== r.en || d.e !== r.e) {
      r.en = d.en;
      r.e = d.e;
      r.emT = performance.now() / 1000;
    }
    if (d.d && !wasDead) {
      drawRoster();
      if (G.state === "play") toast(nameOf(id) + " foi pego!");
      if (NET.host) checkAllDead();
    }
  }
  function updateRemotes(dt, now) {
    for (const r of remotes.values()) {
      const s = r.st,
        E = r.E;
      if (!s) {
        E.root.visible = false;
        continue;
      }
      const f = Math.min(1, dt * 12),
        ox = r.x,
        oz = r.z;
      if (Math.hypot(s.x - r.x, s.z - r.z) > 4 || r.w !== s.w || !los(r.x, r.z, s.x, s.z)) {
        r.x = s.x;
        r.z = s.z;
      } else {
        r.x += (s.x - r.x) * f;
        r.z += (s.z - r.z) * f;
      }
      r.w = s.w;
      {
        const iv = 1 / Math.max(dt, 1e-3),
          k = Math.min(1, dt * 6);
        let ix = (r.x - ox) * iv,
          iz = (r.z - oz) * iv;
        if (Math.hypot(ix, iz) > 8) ix = iz = 0;
        r.vx = (r.vx || 0) + (ix - (r.vx || 0)) * k;
        r.vz = (r.vz || 0) + (iz - (r.vz || 0)) * k;
        if (
          Math.hypot(ix, iz) > 0.1 ||
          (s.v || 0) > 0.05 ||
          s.e ||
          Math.abs((s.y || 0) - (r.ay0 ?? s.y)) > 0.02
        )
          r.lastAct = now;
        r.ay0 = s.y;
      }
      E.root.visible = s.w === P.where && !s.h;
      E.root.position.set(r.x, s.l + (s.j || 0), r.z);
      E.root.rotation.set(0, s.b + Math.PI, 0);
      if (!E.root.visible) {
        rigOff(r.rig);
        continue;
      }
      const RR = r.rig;
      RR.crawlReq = !!s.c;
      RR.wantMove = !!s.mv;
      RR.panic = s.r ? s.pn || 0 : 0;
      RR.airy = (s.j || 0) > 0.03;
      animElf(E, dt, now, {
        panic: s.pn || 0,
        gph: RR.gaitOn ? RR.gph : null,
        limp:
          RR.st === "caindo" || RR.st === "ragdoll"
            ? 1
            : RR.st === "recuperando"
              ? Math.max(0, 1 - RR.t / 1.1)
              : 0,
        air: (s.j || 0) > 0.03,
        walk: s.mv && !s.r && !s.c,
        run: !!s.r,
        moving: !!s.mv,
        crouch: !!s.c,
        carry: s.k,
        hurtT: r.hurtT,
        headYaw: wrapA(s.y - s.b),
        headPitch: Math.max(-0.8, Math.min(0.8, -s.p * 0.75)),
        voice: s.v || 0,
        shout: s.sh || 0,
        tired: !!s.ti,
        emote: s.e === 1 ? "dance" : s.e === 2 ? "point" : null,
        emoteT: r.emT || 0,
      });
      rigUpdate(RR, E, dt, now, s.w);
      eyeBrain(E, { x: r.x, z: r.z, where: s.w, id: r.id, dead: !!s.d }, dt, now, {
        hurt: now - r.hurtT < 0.6,
        dance: s.e === 1,
        run: !!s.r,
        shout: (s.sh || 0) > 0.3,
        tired: !!s.ti,
        dark: s.w >= 0,
        idle: now - (r.lastMv = s.mv ? now : r.lastMv || now) > 4,
      });
      if (E.look === "cobiça" && E.lastLook !== "cobiça") E.sniff = now;
      E.lastLook = E.look;
    }
  }
  // alvos dos inimigos: você + os outros elfos
  function targets() {
    const L = [];
    if (!P.dead)
      L.push({
        id: NET.me,
        local: true,
        x: P.x,
        z: P.z,
        where: P.where,
        crouch: P.crouch,
        hidden: !!P.hidden,
        noise: P.noise || 0,
        safe: inTrailer(),
      });
    for (const r of remotes.values()) {
      const s = r.st;
      if (!s || s.d) continue;
      L.push({
        id: r.id,
        x: s.x,
        z: s.z,
        where: s.w,
        crouch: !!s.c,
        hidden: !!s.h,
        noise: s.n || 0,
        safe: !!s.s,
      });
    }
    return L;
  }
  const MODES = ["wander", "inv", "chase", "look"];
  function snapMons() {
    return mons.map((m) => [
      m.id,
      m.type === "dog" ? 1 : 0,
      m.area,
      +m.x.toFixed(2),
      +m.z.toFixed(2),
      +m.g.rotation.y.toFixed(2),
      Math.max(0, MODES.indexOf(m.mode)),
    ]);
  }
  function applyMons(list) {
    for (const [id, ty, area, x, z, ry, mo] of list) {
      let m = mons.find((q) => q.id === id);
      if (!m) {
        m = addMon(ty ? "dog" : "res", area, x, z);
        m.id = id;
        m.remote = true;
      }
      m.nx = x;
      m.nz = z;
      m.nry = ry;
      const mode = MODES[mo];
      if (mode === "chase" && m.mode !== "chase" && m.area === P.where) {
        const [v, p] = spatial(m.x, m.z, m.type === "dog" ? 30 : 20);
        if (m.type === "dog") bark(v + 0.15, p);
        else beep(170, 0.35, "sawtooth", 0.15 * v + 0.05, p, 1.6);
      }
      m.mode = mode;
    }
  }
  function checkAllDead() {
    if (!NET.host || G.state !== "play") return;
    if (!P.dead) return;
    for (const r of NET.roster) {
      if (r.id === "host") continue;
      const rr = remotes.get(r.id);
      if (!rr || !rr.st || !rr.st.d) return;
    }
    hostEnd("dead");
  }
  function hostEnd(reason, by) {
    send({ t: "end", reason, by });
    endNightMP(reason, by);
  }
  function endNightMP(reason, by) {
    G.state = "between";
    G.term = false;
    $("term").classList.add("hide");
    G.opt = false;
    $("opt").classList.add("hide");
    unlock();
    $("hide").style.display = "none";
    $("hint").textContent = "";
    let head;
    if (reason === "dead")
      head = '<h2 class="dead">Todos foram pegos</h2><p>Ninguém voltou pra caçamba. O trenó parte vazio.</p>';
    else if (P.dead)
      head =
        '<h2 class="dead">Você foi pego</h2><p>Seus colegas partiram sem você. Na próxima noite você volta inteiro.</p>';
    else if (!inTrailer()) {
      P.inv = [null, null, null, null];
      drawInv();
      head =
        '<h2 class="dead">Ficou pra trás!</h2><p>A caçamba partiu sem você. Os presentes nos seus bolsos se perderam.</p>';
    } else
      head =
        reason === "dawn"
          ? "<h2>O dia raiou</h2><p>O trenó arranca puxando a caçamba com o céu já clareando.</p>"
          : `<h2>Partindo!</h2><p>${by && by !== NET.me ? esc(nameOf(by)) + " puxou a alavanca. " : ""}O trenó arranca antes que alguém acenda a luz da varanda.</p>`;
    beep(220, 0.5, "triangle", 0.15, 0, 2);
    const body = head + `<p>Guardado pela equipe nesta noite: <span class="num">${G.haul}</span></p>`;
    if (NET.host) {
      const n = G.night;
      G.night++;
      if (G.night > 3) {
        const okQ = G.bank >= G.quota;
        screen(
          body +
            (okQ
              ? `<p>Jack O'Lantern conta os presentes e sorri com todos os dentes tortos. <b>Cota batida!</b></p><p>Total roubado: ${G.total}.</p>`
              : `<p>Prazo encerrado. Faltaram <span class="num">${G.quota - G.bank}</span> pra cota. Jack transforma a equipe em enfeite de varanda.</p>`),
          okQ ? "Jogar de novo" : "Começar de novo",
          () => {
            Object.assign(G, { night: 1, bank: 0, total: 0 });
            hostStartNight();
          },
        );
      } else
        screen(
          body +
            `<p>Cota do Jack: <span class="num">${G.bank} / ${G.quota}</span> · faltam ${3 - n} noite${3 - n > 1 ? "s" : ""}.</p>`,
          "Próxima noite",
          hostStartNight,
        );
    } else {
      const last = G.night >= 3;
      screen(
        body +
          (last
            ? G.bank >= G.quota
              ? "<p><b>Cota batida!</b></p>"
              : `<p>Faltaram ${G.quota - G.bank} pra cota.</p>`
            : `<p>Cota do Jack: <span class="num">${G.bank} / ${G.quota}</span></p>`) +
          '<p class="small">Esperando o anfitrião começar a próxima noite…</p>',
      );
    }
  }
  // ---------- loop ----------
  const keys = {};
  function onPorch() {
    if (P.where >= 0) return false;
    for (const h of houses) if (P.x > h.x + 2 && P.x < h.x + 8 && P.z > h.pz0 && P.z < h.pz1) return true;
    return false;
  }
  let lift = 0;
  const _cq = new THREE.Quaternion(),
    _flipQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  function spectate(dt, now) {
    const alive = [...remotes.values()].filter((r) => r.st && !r.st.d);
    if (!alive.length) {
      $("hint").textContent = "Você foi pego.";
      return;
    }
    G.spec = (G.spec || 0) % alive.length;
    const r = alive[G.spec],
      s = r.st;
    P.where = s.w;
    P.x = r.x;
    P.z = r.z;
    P.hidden = null;
    const fx = -Math.sin(s.y),
      fz = -Math.cos(s.y);
    tmp.set(r.x - fx * 1.8, 1.4, r.z - fz * 1.8);
    cam.position.lerp(tmp, Math.min(1, dt * 6));
    cam.lookAt(r.x, 0.8, r.z);
    $("hint").textContent = `Você foi pego · assistindo ${nameOf(r.id)} · clique pra trocar`;
  }
  function update(dt, now) {
    G.min += dt / 0.6;
    const auth = !NET.on || NET.host;
    if (auth) {
      if (G.min >= G.nextRes) {
        spawnResident();
        G.nextRes += G.resGap * rnd(0.8, 1.2);
      }
      if (G.dogs.length && G.min >= G.dogs[0]) {
        G.dogs.shift();
        spawnDog();
      }
    }
    if (G.min >= 30 * 60) {
      if (!NET.on) return inTrailer() ? leave(true) : die("O dia raiou e a caçamba partiu sem você.");
      if (NET.host) return hostEnd("dawn");
    }
    const frozen = P.hidden || G.busy || G.term || G.opt || G.paused || P.dead || now < (P.ragUntil || 0);
    if (!frozen) {
      if (keys.ArrowLeft) P.yaw += 2.2 * dt;
      if (keys.ArrowRight) P.yaw -= 2.2 * dt;
    }
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0),
      s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0),
      mv = !!(f || s) && !frozen;
    const run = (keys.ShiftLeft || keys.ShiftRight) && mv && !P.tired && P.stam > 0 && !P.crouch && !P.groggy;
    P.mvNow = mv;
    P.runNow = run;
    if (P.emote && (mv || (P.emote === "point" && now - P.emoteT > 2.5))) P.emote = null;
    const wkg = weight();
    if (run) {
      P.stam -= (9 + wkg * 2.6) * dt;
      if (P.stam <= 0) {
        P.stam = 0;
        P.tired = true;
      }
    } else {
      P.stam = Math.min(100, P.stam + Math.max(4, (mv ? 10 : 17) - wkg * 0.5) * dt);
      if (P.tired && P.stam > 35) P.tired = false;
    }
    const sp =
      (run ? 4 : P.crouch ? 1.1 : 2.1) *
      Math.max(0.65, 1 - wkg / 35) *
      rigSpeed() *
      (P.groggy ? (RIG.st === "recuperando" ? 0.65 : 0.5) : 1);
    // ---- movimento: só o collider principal (cone) decide onde você está ----
    let tvx = 0,
      tvz = 0;
    if (mv) {
      P.grogT = P.groggy ? (P.grogT || 0) + dt : 0;
      const gt = P.grogT,
        cy = P.yaw + (P.groggy ? Math.sin(gt * 2.1) * 0.55 + Math.sin(gt * 5.3 + 1) * 0.3 : 0),
        dx = f * -Math.sin(cy) + s * Math.cos(cy),
        dz = f * -Math.cos(cy) - s * Math.sin(cy),
        l = Math.hypot(dx, dz);
      P.mvYaw = Math.atan2(-dx, -dz);
      tvx = (dx / l) * sp;
      tvz = (dz / l) * sp;
      P.bob += dt * sp * 3.2;
    }
    {
      const k = 1 - Math.exp(-dt * (mv ? 16 : 20));
      P.cvx = (P.cvx || 0) + (tvx - (P.cvx || 0)) * k;
      P.cvz = (P.cvz || 0) + (tvz - (P.cvz || 0)) * k;
    } // arranque e freada de ~0,12 s
    if (RAGST[RIG.st]) {
      const kf = Math.exp(-dt * 3.5);
      P.kbx = (P.kbx || 0) * kf;
      P.kbz = (P.kbz || 0) * kf;
    } else P.kbx = P.kbz = 0; // empurrão de queda: o cone desliza com atrito
    if (!P.hidden && !P.dead) {
      const ox = P.x,
        oz = P.z,
        ix = P.cvx + (P.kbx || 0),
        iz = P.cvz + (P.kbz || 0);
      const hit = coneMove(P, ix * dt, iz * dt, P.jy || 0);
      // trombada: só a velocidade do cone contra o que o bloqueou (resto de contato parado não conta)
      if (hit) {
        const vin = -((P.vx || 0) * hit.nx + (P.vz || 0) * hit.nz);
        if (vin > 0.5) rigBump(hit.nx, hit.nz, vin, now);
        if (RAGST[RIG.st]) {
          const d = P.kbx * hit.nx + P.kbz * hit.nz;
          if (d < 0) {
            P.kbx -= d * hit.nx;
            P.kbz -= d * hit.nz;
          }
        }
      }
    }
    {
      if (
        Math.hypot(P.vx || 0, P.vz || 0) > 0.1 ||
        MIC.level > 0.05 ||
        P.emote ||
        Math.abs(P.yaw - (P.ay0 ?? P.yaw)) > 0.02
      )
        P.lastAct = now;
      P.ay0 = P.yaw;
      const ix = 1 / Math.max(dt, 1e-3);
      P.vx = (P.x - (P.lx ?? P.x)) * ix;
      P.vz = (P.z - (P.lz ?? P.z)) * ix;
      P.lx = P.x;
      P.lz = P.z;
    }
    if (P.jy > 0 || P.jv > 0) {
      P.jv -= 9.8 * dt;
      P.jy = (P.jy || 0) + P.jv * dt;
      if (P.jy <= 0) {
        if (P.jv < -2.2) {
          noise(0.08, 0.18, 0, 260);
          P.landT = now;
        }
        P.jy = 0;
        P.jv = 0;
      }
    }
    // jogador × jogador: cone contra cone, cada um corrige só o próprio (metade); trombada pela velocidade relativa
    if (!P.hidden && !P.dead)
      for (const r of remotes.values()) {
        const q = r.st;
        if (!q || q.d || q.h || q.w !== P.where) continue;
        const ex = P.x - r.x,
          ez = P.z - r.z,
          d = Math.hypot(ex, ez),
          R2 = CONE.pp;
        if (d < R2 && d > 1e-4) {
          const nx = ex / d,
            nz = ez / d,
            k = (R2 - d) * 0.5;
          coneMove(P, nx * k, nz * k, P.jy || 0);
          const rel = ((r.vx || 0) - (P.vx || 0)) * nx + ((r.vz || 0) - (P.vz || 0)) * nz;
          if (rel > 0.8 && !(r.bumpT > now - 0.4)) {
            r.bumpT = now;
            rigBump(nx, nz, rel * 0.75, now);
          }
        }
      }
    P.noise = P.dead || frozen || !mv ? 0 : run ? 11 : P.crouch ? 0 : 4;
    if (now - (P.landT || -9) < 0.2) P.noise = Math.max(P.noise, 5);
    if (MIC.hear && !G.opt && !P.dead) P.noise = Math.max(P.noise, MIC.level * 9 + MIC.shout * 16);
    if (now - P.hurtT > 5 && !P.dead) P.hp = Math.min(100, P.hp + 3 * dt);
    if (P.dead) {
      spectate(dt, now);
      ELF.root.position.set(P.deathX, 0, P.deathZ);
      animElf(ELF, dt, now, { headYaw: 0, headPitch: 0, hurtT: -9, limp: 1 });
      rigUpdate(RIG, ELF, dt, now, P.deathW);
    } else {
      lift = lerp(lift, onPorch() ? 0.3 : 0, Math.min(1, dt * 10));
      placeElf(dt, now, mv, run);
      if (P.hidden) cam.position.set(P.hidden.x, 1.1, P.hidden.z);
      else {
        ELF.root.updateMatrixWorld(true);
        ELF.eye.getWorldPosition(cam.position);
        if (RIG.eyeT) cam.position.lerp(RIG.eyeT, 0.65 * (1 - RIG.camW));
        if (!RIG.co) RIG.co = new THREE.Vector3();
        _ra.subVectors(cam.position, ELF.root.position);
        if (RIG.coR) RIG.co.lerp(_ra, Math.min(1, dt * 16));
        else RIG.co.copy(_ra);
        RIG.coR = true;
        cam.position.copy(ELF.root.position).add(RIG.co);
      }
      cam.rotation.set(P.pitch, P.yaw, 0);
      {
        const rg = RIG.st === "caindo" || RIG.st === "ragdoll",
          drag = rg && Math.hypot(P.cvx || 0, P.cvz || 0) > 0.15;
        RIG.camW += ((rg ? (drag ? 0.4 : 1) : 0) - RIG.camW) * Math.min(1, dt * (rg ? 4 : 2.5));
        if (RIG.camW > 0.005 && !P.hidden) {
          ELF.head.getWorldQuaternion(_cq);
          _cq.multiply(_flipQ);
          RIG.cq.slerp(_cq, Math.min(1, dt * 5));
          cam.quaternion.slerp(RIG.cq, RIG.camW);
          cam.position.y = Math.max(cam.position.y, 0.16 + lift);
        } else RIG.cq.copy(cam.quaternion);
      }
      if (RIG.tp && !P.hidden) {
        const hp = RIG.hip;
        cam.position.set(hp.x + Math.sin(P.yaw) * 2.1, hp.y + 1.15, hp.z + Math.cos(P.yaw) * 2.1);
        cam.lookAt(hp.x, hp.y + 0.3, hp.z);
      }
      ELF.head.visible = RIG.tp;
    }
    flash.intensity = P.dead ? 0 : P.hidden ? 0.35 : P.flash ? 1.7 : 0;
    env();
    updateRemotes(dt, now);
    let danger = 0;
    const safe = inTrailer();
    cam.getWorldDirection(tmp2);
    const TG = auth ? targets() : null;
    for (const m of mons) {
      const same = m.area === P.where,
        d = Math.hypot(P.x - m.x, P.z - m.z),
        k = m.k;
      m.cd -= dt;
      if (same && !G.seen[m.type] && d < 14 && !P.hidden && !P.dead) {
        tmp.set(m.x - P.x, 0, m.z - P.z).normalize();
        if (tmp.dot(tmp2) > 0.6 && los(P.x, P.z, m.x, m.z)) {
          G.seen[m.type] = true;
          toast(`Bestiário atualizado: ${m.type === "dog" ? "Cachorro" : "Morador"}`);
        }
      }
      if (m.remote) {
        const fm = Math.min(1, dt * 10);
        if (Math.hypot(m.nx - m.x, m.nz - m.z) > 3) {
          m.x = m.nx;
          m.z = m.nz;
        } else {
          m.x += (m.nx - m.x) * fm;
          m.z += (m.nz - m.z) * fm;
        }
        m.g.rotation.y += wrapA(m.nry - m.g.rotation.y) * fm;
        if (m.mode === "chase" && same) danger = Math.max(danger, 1 - d / (m.type === "dog" ? 12 : 10));
      } else {
        if (m.wait > 0) {
          m.wait -= dt;
          m.g.position.set(m.x, 0, m.z);
          continue;
        }
        if (m.type === "res") {
          let seen = null,
            sd = 1e9,
            heard = null,
            hd = 1e9;
          for (const p of TG) {
            if (p.where !== m.area || p.hidden) continue;
            const dd = Math.hypot(p.x - m.x, p.z - m.z),
              ang = Math.atan2(p.x - m.x, p.z - m.z) - m.g.rotation.y,
              da = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang)));
            if ((dd < 1.1 || (dd < (p.crouch ? 3.5 : 8) && da < 1.0)) && dd < sd && los(m.x, m.z, p.x, p.z)) {
              seen = p;
              sd = dd;
            }
            if (p.noise >= dd && dd < hd) {
              heard = p;
              hd = dd;
            }
          }
          if (seen) {
            if (m.mode !== "chase" && same) {
              const [v, p] = spatial(m.x, m.z, 20);
              beep(170, 0.35, "sawtooth", 0.15 * v + 0.05, p, 1.6);
            }
            m.mode = "chase";
            m.t = 3;
            setTarget(m, seen.x, seen.z);
          } else if (heard && m.mode !== "chase") {
            m.mode = "inv";
            m.t = 6;
            setTarget(m, heard.x, heard.z);
          }
          if (m.mode === "chase" || m.mode === "inv") {
            const dd = goTarget(m, m.mode === "chase" ? k.chase : k.inv, dt);
            m.t -= dt;
            if (!seen && (dd < 0.5 || m.t <= 0)) {
              m.mode = "look";
              m.t = 2.5;
            }
            if (m.mode === "chase" && same) danger = Math.max(danger, 1 - d / 10);
          } else if (m.mode === "look") {
            m.g.rotation.y += dt * 2;
            m.t -= dt;
            if (m.t <= 0) m.mode = "wander";
          } else wander(m, dt);
        } else {
          let heard = null,
            hd = 1e9;
          for (const p of TG) {
            if (p.where !== -1 || p.safe) continue;
            const dd = Math.hypot(p.x - m.x, p.z - m.z);
            if (p.noise >= dd * 0.8 && dd < hd) {
              heard = p;
              hd = dd;
            }
          }
          if (heard) {
            if (m.mode !== "chase" && same) {
              const [v, p] = spatial(m.x, m.z, 30);
              bark(v + 0.15, p);
            }
            m.mode = "chase";
            m.t = 4;
            setTarget(m, heard.x, heard.z);
          }
          if (m.mode === "chase") {
            const dd = goTarget(m, k.chase, dt);
            m.t -= dt;
            if (same) danger = Math.max(danger, 1 - d / 12);
            if (dd < 0.4 || m.t <= 0) {
              m.mode = "look";
              m.t = 2.5;
            }
          } else if (m.mode === "look") {
            m.t -= dt;
            m.g.rotation.y += Math.sin(now * 6) * dt * 3;
            if (m.t <= 0) m.mode = "wander";
          } else wander(m, dt);
        }
        for (const p of TG) {
          if (p.where !== m.area || p.hidden || p.safe || m.cd > 0) continue;
          if (Math.hypot(p.x - m.x, p.z - m.z) < 0.65) {
            if (p.local) {
              hurt(m, now);
              if (G.state !== "play") return;
            } else {
              m.cd = 1.8;
              m.wait = 1.3;
              send({ t: "hit", to: p.id, dmg: k.dmg, type: m.type, x: +m.x.toFixed(2), z: +m.z.toFixed(2) });
            }
          }
        }
      }
      if (m.g.userData.tail)
        m.g.userData.tail.rotation.z = Math.sin(now * (m.mode === "chase" ? 16 : 6)) * 0.5;
      m.g.position.set(m.x, 0, m.z);
      m.snd -= dt;
      if (m.snd <= 0) {
        m.snd = m.mode === "chase" ? 0.3 : 0.55;
        if (same) {
          const [v, p] = spatial(m.x, m.z, 14);
          if (v > 0) {
            if (m.type === "dog") noise(0.06, 0.18 * v, p, m.mode === "chase" ? 500 : 1500);
            else noise(0.08, 0.3 * v, p, 220);
          }
        }
      }
    }
    $("vig").style.opacity = P.dead ? 0 : danger.toFixed(2);
    // rede
    if (NET.on) {
      NET.sendT -= dt;
      if (NET.sendT <= 0) {
        NET.sendT = 1 / 15;
        sendState();
      }
      if (NET.host) {
        NET.monT -= dt;
        if (NET.monT <= 0) {
          NET.monT = 0.1;
          if (mons.length) send({ t: "mons", m: snapMons() });
        }
        NET.timeT -= dt;
        if (NET.timeT <= 0) {
          NET.timeT = 1;
          send({ t: "time", min: +G.min.toFixed(1) });
        }
      }
    }
    // olhar / interação
    let look = null;
    if (!P.hidden && !G.term && !P.dead) {
      ray.setFromCamera(center, cam);
      const hit = ray.intersectObjects(
        presents.filter((p) => p.area === P.where).map((p) => p.g),
        true,
      )[0];
      if (hit && hit.distance < 1.8) look = { item: hit.object.parent.userData.item };
      else if (P.where >= 0) {
        cam.getWorldDirection(tmp);
        for (const c of closets) {
          if (c.area !== P.where) continue;
          const dx = c.x - P.x,
            dz = c.z - P.z,
            d = Math.hypot(dx, dz);
          if (
            d < 1.6 &&
            (dx * tmp.x + dz * tmp.z) / d > 0.75 &&
            los(P.x, P.z, (P.x + c.ex) / 2, (P.z + c.ez) / 2)
          ) {
            look = { closet: c };
            break;
          }
        }
      }
    }
    P.look = look;
    const door = P.dead ? null : nearDoor(),
      pc = !P.dead && inTrailer() && Math.hypot(P.x - TRAILER.pc.x, P.z - TRAILER.pc.z) < 1.5;
    $("prompt").innerHTML =
      P.hidden || G.term || P.dead
        ? ""
        : look && look.item
          ? `[E] pegar presente${P.reveal && P.reveal.it === look.item && now < P.reveal.until ? `<small>${look.item.name} · valor ${look.item.value} · ${look.item.weight} kg</small>` : ""}`
          : look && look.closet
            ? "[E] se esconder no armário"
            : door
              ? door.label
              : pc
                ? "[E] usar o computador"
                : safe
                  ? P.inv.some(Boolean)
                    ? "[E] guardar presentes · [T] partir"
                    : `[T] partir e encerrar a noite${NET.on ? " (pra todo mundo)" : ""}`
                  : "";
    glows = glows.filter((g) => {
      const t = (now - g.t0) / 3.2;
      if (t >= 1) {
        level.remove(g.m);
        return false;
      }
      g.m.material.opacity = 0.2 * Math.sin(Math.PI * t) * (1 + 0.25 * Math.sin(now * 9));
      return true;
    });
    hud(now);
    if (NET.on && (NET.rosT = (NET.rosT || 0) - dt) <= 0) {
      NET.rosT = 0.25;
      drawRoster();
    }
  }
  function nearDoor() {
    if (P.where < 0) {
      for (const h of houses)
        if (Math.hypot(P.x - h.door.x, P.z - h.door.z) < 1.3)
          return h.main != null
            ? { label: "[E] entrar na casa", go: () => enter(h) }
            : { label: "Trancada. Procure a luz da varanda acesa." };
      return null;
    }
    const I = interiors[P.where];
    return Math.hypot(P.x - I.exit.x, P.z - I.exit.z) < 1.3
      ? { label: "[E] sair pra rua", go: exitHouse }
      : null;
  }
  function fade(fn) {
    G.busy = true;
    $("fade").style.opacity = 1;
    noise(0.25, 0.2, 0, 300);
    setTimeout(() => {
      fn();
      setTimeout(() => {
        $("fade").style.opacity = 0;
        G.busy = false;
      }, 120);
    }, 240);
  }
  function enter(h) {
    fade(() => {
      const I = interiors[h.main];
      P.where = h.main;
      P.x = I.entry.x;
      P.z = I.entry.z;
      P.yaw = 0;
      P.pitch = 0;
    });
  }
  function exitHouse() {
    const h = mains[P.where];
    fade(() => {
      P.where = -1;
      P.x = h.door.x;
      P.z = h.door.z + h.s * 0.6;
      P.yaw = h.north ? Math.PI : 0;
      P.pitch = 0;
    });
  }
  let glows = [];
  function glow(w, d, x, y, z) {
    const m = mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        color: 0x7dffb0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
      x,
      y,
      z,
    );
    m.rotation.x = -Math.PI / 2;
    glows.push({ m, t0: performance.now() / 1000 });
  }
  function scan(now) {
    if (now < scanCd) return;
    scanCd = now + 2.5;
    ELF.sniff = DOLL.sniff = now;
    beep(400, 0.4, "sine", 0.08, 0, 3);
    const wv = $("wave");
    wv.classList.remove("go");
    void wv.offsetWidth;
    wv.classList.add("go");
    if (P.look && P.look.item) P.reveal = { it: P.look.item, until: now + 5 };
    const R = 8,
      near = (x0, z0, x1, z1) =>
        Math.hypot(Math.max(x0 - P.x, 0, P.x - x1), Math.max(z0 - P.z, 0, P.z - z1)) <= R;
    if (P.where < 0) {
      for (const h of mains)
        if (presents.some((p) => p.area === h.main) && near(h.x + 2, h.pz0, h.x + 8, h.pz1))
          glow(6, 2.5, h.x + 5, 0.33, (h.pz0 + h.pz1) / 2);
      return;
    }
    const has = new Set();
    for (const p of presents)
      if (p.area === P.where) {
        const r = ROOM[cellOf(p.g.position.x, p.g.position.z)];
        if (r >= 0) has.add(r);
      }
    for (const r of rooms)
      if (r.area === P.where && has.has(r.id) && near(r.x * C, r.z * C, (r.x + r.w) * C, (r.z + r.d) * C))
        glow(r.w * C, r.d * C, r.cx, 0.06, r.cz);
  }
  function act(code) {
    const now = performance.now() / 1000;
    if (G.busy || P.dead) return;
    if (code === "KeyE") {
      if (P.hidden) {
        const c = P.hidden;
        P.hidden = null;
        [P.x, P.z] = coneFreeNear(c.ex, c.ez);
        $("hide").style.display = "none";
        noise(0.15, 0.15, 0, 500);
        return;
      }
      const L = P.look;
      if (L && L.item) {
        const it = L.item;
        let i = P.inv[P.sel] ? P.inv.indexOf(null) : P.sel;
        if (i < 0) return toast("Bolsos cheios! Larga algo com Q.");
        if (NET.on) {
          if (NET.host) hostPick(it.id, "host");
          else if (P.pending !== it.id) {
            P.pending = it.id;
            send({ t: "pickReq", item: it.id });
          }
          return;
        }
        ELF.pick = DOLL.pick = now;
        P.inv[i] = it;
        P.sel = i;
        level.remove(it.g);
        presents.splice(presents.indexOf(it), 1);
        beep(880, 0.08, "triangle", 0.1);
        drawInv();
        return;
      }
      if (L && L.closet) {
        P.hidden = L.closet;
        P.yaw = L.closet.yaw;
        P.pitch = 0;
        $("hide").style.display = "block";
        noise(0.15, 0.15, 0, 500);
        return;
      }
      const d = nearDoor();
      if (d && d.go) return d.go();
      if (inTrailer() && Math.hypot(P.x - TRAILER.pc.x, P.z - TRAILER.pc.z) < 1.5) return openTerm();
      if (inTrailer()) deposit();
    } else if (code === "KeyC") {
      if (!P.hidden) P.crouch = !P.crouch;
    } else if (code === "KeyQ") {
      const it = P.inv[P.sel];
      if (!it || P.hidden) return;
      P.inv[P.sel] = null;
      let x = P.x - Math.sin(P.yaw) * 0.5,
        z = P.z - Math.cos(P.yaw) * 0.5;
      if (blocked(x, z, 0.15, PLAYER)) {
        x = P.x;
        z = P.z;
      }
      place(it, x, z, 0, P.where);
      netDrop(it, x, z, 0, P.where);
      drawInv();
    } else if (code === "KeyF") {
      P.flash = !P.flash;
      beep(1200, 0.03, "square", 0.05);
    } else if (code === "KeyT") {
      if (inTrailer()) {
        if (!NET.on) leave(false);
        else if (NET.host) hostEnd("leave", "host");
        else send({ t: "leave" });
      }
    } else if (code === "KeyR") scan(now);
    else if (code === "KeyX") {
      if (!P.hidden && RIG.st === "normal") rigFall(-Math.sin(P.yaw), -Math.cos(P.yaw), 1.6, 1.4, now);
    } else if (code === "Space") {
      if (!P.hidden && RIG.st === "normal" && !(P.jy > 0) && !G.term && P.stam > 8) {
        P.jv = 3.1;
        P.jy = 0.001;
        P.stam -= 6;
        P.crouch = false;
        P.emote = null;
      }
    } else if (code === "F3") {
      RIG.dbg = !RIG.dbg;
      if (!RIG.dbg) dbgHide();
    } else if (code === "F4") {
      RIG.tp = !RIG.tp;
    } else if (code === "KeyG" || code === "KeyH") {
      const e = code === "KeyG" ? "dance" : "point";
      if (P.hidden) return;
      P.emote = P.emote === e ? null : e;
      P.emoteT = now;
      P.emoteN = (P.emoteN || 0) + 1;
    } else if (code === "KeyM") {
      dollOn = !dollOn;
    } else if (/^Digit[1-4]$/.test(code)) {
      P.sel = +code[5] - 1;
      drawInv();
    }
  }
  function placeElf(dt, now, mv, run) {
    if (ELF.root.parent !== level) level.add(ELF.root);
    if (P.bodyYaw == null) P.bodyYaw = P.yaw;
    let tgt = P.bodyYaw;
    if (mv && P.mvYaw != null) {
      let my = P.mvYaw;
      if (Math.abs(wrapA(my - P.yaw)) > Math.PI / 2 + 0.1) my += Math.PI;
      tgt = my;
    }
    let d = wrapA(tgt - P.yaw);
    d = Math.max(-0.87, Math.min(0.87, d));
    tgt = P.yaw + d;
    P.bodyYaw += wrapA(tgt - P.bodyYaw) * Math.min(1, dt * (mv ? 10 : 6));
    const r = wrapA(P.bodyYaw - P.yaw);
    if (Math.abs(r) > 0.87) P.bodyYaw = P.yaw + Math.sign(r) * 0.87;
    const by = P.hidden ? P.hidden.yaw : P.bodyYaw,
      hy = P.hidden ? 0 : wrapA(P.yaw - P.bodyYaw),
      hp = Math.max(-0.8, Math.min(0.8, -P.pitch * 0.75));
    ELF.root.visible = !P.hidden;
    ELF.root.position.set(P.x, lift + (P.jy || 0), P.z);
    ELF.root.rotation.set(0, by + Math.PI, 0);
    const lp =
      RIG.st === "caindo" || RIG.st === "ragdoll"
        ? 1
        : RIG.st === "recuperando"
          ? Math.max(0, 1 - RIG.t / 1.1)
          : 0;
    const asp = Math.hypot(P.vx || 0, P.vz || 0),
      amv = mv && asp > 0.35;
    mv = amv;
    run = run && asp > 2.2;
    {
      let th = 0;
      if (!P.hidden && !P.dead)
        for (const m of mons)
          if (m.area === P.where) {
            const d = Math.hypot(m.x - P.x, m.z - P.z);
            if (d < 10 && los(P.x, P.z, m.x, m.z)) th = Math.max(th, Math.min(1, (10 - d) / 5));
          }
      P.panic = th * (mv ? 1 : 0.6);
      RIG.panic = run ? th : 0;
    } // bicho perto: medo   // anima pela velocidade real: empurrando a parede = parado
    const it = P.inv[P.sel],
      st = {
        walk: mv && !run && !P.crouch,
        run,
        moving: mv,
        crouch: P.crouch || !!P.hidden,
        carry: it ? it.color : 0,
        hurtT: P.hurtT,
        headYaw: hy,
        headPitch: hp,
        voice: MIC.level,
        shout: MIC.shout,
        tired: P.tired,
        emote: P.emote,
        emoteT: P.emoteT,
        limp: lp,
        air: (P.jy || 0) > 0.03,
        gph: RIG.gaitOn ? RIG.gph : null,
        panic: P.panic,
      };
    RIG.crawlReq = P.crouch && !P.hidden;
    RIG.wantMove = Math.hypot(P.cvx || 0, P.cvz || 0) > 0.15;
    RIG.airy = (P.jy || 0) > 0.03;
    if (mv) P.lastMove = now;
    animElf(ELF, dt, now, st);
    if (P.hidden) rigOff(RIG);
    else rigUpdate(RIG, ELF, dt, now, P.where);
    eyeBrain(ELF, { x: P.x, z: P.z, where: P.where, id: NET.me, local: true, dead: P.dead }, dt, now, {
      hurt: now - P.hurtT < 0.6,
      dance: P.emote === "dance",
      run,
      shout: MIC.shout > 0.3,
      tired: P.tired,
      dark: P.where >= 0 && !P.flash,
      idle: !mv && now - (P.lastMove || 0) > 4,
    });
    if (ELF.look === "cobiça" && ELF.lastLook !== "cobiça") ELF.sniff = now;
    ELF.lastLook = ELF.look;
    DOLL.sniff = ELF.sniff;
    animElf(DOLL, dt, now, Object.assign({}, st, { inert: ELF.inert }));
    if (!P.hidden) copyPose(ELF, DOLL);
    copyEyes(ELF, DOLL);
  }
  function renderDoll() {
    if (!dollOn) return;
    const r = $("doll").getBoundingClientRect(),
      b = box.getBoundingClientRect();
    if (!r.width) return;
    dcam.aspect = r.width / r.height;
    dcam.updateProjectionMatrix();
    const vx = r.left - b.left,
      vy = b.bottom - r.bottom;
    renderer.autoClear = false;
    renderer.setScissorTest(true);
    renderer.setViewport(vx, vy, r.width, r.height);
    renderer.setScissor(vx, vy, r.width, r.height);
    renderer.clearDepth();
    renderer.render(dollScene, dcam);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, b.width, b.height);
    renderer.autoClear = true;
  }
  let last = performance.now();
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    micTick(dt);
    voiceMix(dt);
    const now = t / 1000;
    if (G.state === "play" && (!G.paused || NET.on)) update(dt, now);
    else if (G.state === "play") {
      placeElf(dt, now, false, false);
      ELF.root.updateMatrixWorld(true);
      ELF.eye.getWorldPosition(cam.position);
      cam.rotation.set(P.pitch, P.yaw, 0);
      env();
      hud(now);
    } else if (G.state === "menu") {
      const a = now * 0.04;
      cam.position.set(30 + Math.sin(a) * 20, 2.4, 21 + Math.cos(a * 1.3) * 1.8);
      cam.lookAt(30 + Math.sin(a + 0.9) * 14, 2.6, 21 + Math.cos(a) * 6);
      env();
    }
    if (G.state !== "play" && NET.on) {
      NET.sendT -= dt;
      if (NET.sendT <= 0) {
        NET.sendT = 0.5;
      }
    }
    renderer.render(scene, cam);
    if (G.state === "play" && !P.dead) renderDoll();
  }
  // ---------- entrada ----------
  addEventListener("keydown", (e) => {
    if (e.code === "KeyV") MIC.ptt = true;
    if (G.state === "play" && (e.code === "KeyO" || (G.opt && e.code === "Escape")) && !G.term) {
      e.preventDefault();
      G.opt ? closeOpt() : openOpt();
      return;
    }
    if (G.opt) return;
    if (G.state !== "play" || G.paused) return;
    if (G.term) {
      if (/^Digit[1-3]$/.test(e.code)) {
        G.tab = +e.code[5] - 1;
        termHTML();
      } else if (e.code === "Escape" || e.code === "KeyE" || e.code === "Tab") {
        e.preventDefault();
        closeTerm();
      }
      return;
    }
    if (/^(Arrow|Space|Tab|F3|F4)/.test(e.code)) e.preventDefault();
    if (!keys[e.code]) act(e.code);
    keys[e.code] = true;
  });
  addEventListener("keyup", (e) => {
    keys[e.code] = false;
    if (e.code === "KeyV") MIC.ptt = false;
  });
  addEventListener("blur", () => {
    for (const k in keys) keys[k] = false;
  });
  let drag = false,
    hadLock = false;
  cv.addEventListener("mousedown", () => {
    drag = true;
    if (G.state !== "play" || G.term || G.opt) return;
    if (P.dead) {
      G.spec = (G.spec || 0) + 1;
      return;
    }
    if (G.paused) {
      G.paused = false;
      $("hint").textContent = "";
      ac();
    }
    if (document.pointerLockElement !== cv) lock();
  });
  addEventListener("mouseup", () => {
    drag = false;
  });
  addEventListener("mousemove", (e) => {
    if (G.state !== "play" || G.paused || G.term || G.opt || P.dead) return;
    if (document.pointerLockElement === cv || drag) {
      P.yaw -= e.movementX * 0.0024;
      P.pitch = Math.max(-1.3, Math.min(1.3, P.pitch - e.movementY * 0.0024));
    }
  });
  cv.addEventListener(
    "wheel",
    (e) => {
      if (G.state !== "play") return;
      e.preventDefault();
      P.sel = (P.sel + (e.deltaY > 0 ? 1 : 3)) % 4;
      drawInv();
    },
    { passive: false },
  );
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === cv) hadLock = true;
    else if (hadLock && G.state === "play" && !G.term && !G.opt && !P.dead) {
      G.paused = true;
      for (const k in keys) keys[k] = false;
      $("hint").textContent = NET.on
        ? "Mouse solto (o jogo continua) · clique pra voltar"
        : "Pausado · clique no jogo para continuar";
    }
  });
  // ---------- menu principal ----------
  $("mname").value = NET.name;
  $("mname").oninput = (e) => {
    NET.name = e.target.value.trim().slice(0, 16) || "Elfo";
    try {
      localStorage.setItem("elfos-nome", NET.name);
    } catch (x) {}
  };
  $("msolo").onclick = () => {
    NET.on = false;
    NET.roster = [];
    startNight();
  };
  $("mhost").onclick = hostGame;
  $("mjoin").onclick = joinGame;
  $("mcode").onkeydown = (e) => {
    if (e.key === "Enter") joinGame();
  };
  $("mmic").onclick = openOpt;
  $("lstart").onclick = () => {
    if (NET.host) hostStartNight();
  };
  $("lback").onclick = () => location.reload();
  $("lcopy").onclick = () => {
    try {
      navigator.clipboard.writeText(NET.code).then(
        () => {
          $("lcopy").textContent = "Copiado!";
        },
        () => {},
      );
    } catch (e) {}
  };
  G.state = "menu";
  G.min = 19.6 * 60;
  P.where = -1;
  {
    const R0 = Math.random;
    Math.random = mulberry(7);
    build();
    Math.random = R0;
  }
  requestAnimationFrame(frame);
}
