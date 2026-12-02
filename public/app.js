(() => {
  const money = value => `${Number(value).toLocaleString('ko-KR')}원`;
  const distance = value => `${Number(value).toFixed(2)} km`;
  const time = (date, time) => `${date || '-'} ${time || ''}`.trim();
  const colorFor = (price, min, max) => {
    const ratio = max === min ? 0 : (price - min) / (max - min);
    const hue = Math.round(120 - ratio * 120);
    return `hsl(${hue} 75% 42%)`;
  };
  const brandLogos = Object.freeze({
    SKE: {name: 'SK에너지', src: 'brand-logos/ske.jpg'},
    GSC: {name: 'GS칼텍스', src: 'brand-logos/gsc.jpg'},
    HDO: {name: 'HD현대오일뱅크', src: 'brand-logos/hdo.jpg'},
    SOL: {name: 'S-OIL', src: 'brand-logos/sol.jpg'},
    RTO: {name: '알뜰주유소', src: 'brand-logos/rto.jpg'},
    RTX: {name: '알뜰(EX)', src: 'brand-logos/rtx.jpg'}
  });
  const brandNames = Object.freeze({
    SKE: 'SK에너지', GSC: 'GS칼텍스', HDO: 'HD현대오일뱅크',
    SOL: 'S-OIL', RTO: '알뜰주유소', RTX: '알뜰(EX)', ETC: '기타'
  });
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  fetch('data.json', {cache: 'no-store'}).then(response => {
    if (!response.ok) throw new Error(`data.json ${response.status}`);
    return response.json();
  }).then(data => {
    const stations = data.stations || [];
    const prices = stations.map(s => s.price);
    const min = Math.min(...prices), max = Math.max(...prices);
    const map = L.map('map').setView([data.anchor.latitude, data.anchor.longitude], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {attribution: '&copy; OpenStreetMap contributors'}).addTo(map);
    L.marker([data.anchor.latitude, data.anchor.longitude]).addTo(map).bindPopup(`<strong>${escapeHtml(data.anchor.name)}</strong><br>${escapeHtml(data.anchor.address)}`);
    const markers = new Map();
    stations.forEach(station => {
      const markerColor = colorFor(station.price, min, max);
      const brand = brandLogos[station.brand_code];
      const brandHtml = brand ? `<img class="price-marker-brand" src="${brand.src}" alt="${escapeHtml(brand.name)}" title="${escapeHtml(brand.name)}">` : '';
      const priceIcon = L.divIcon({
        className: 'price-marker-icon',
        html: `<span class="price-marker" style="--marker-color:${markerColor}">${brandHtml}<span>${escapeHtml(money(station.price))}</span></span>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        popupAnchor: [0, -29]
      });
      const marker = L.marker([station.latitude, station.longitude], {icon: priceIcon}).addTo(map);
      marker.bindPopup(`<strong>${escapeHtml(station.name)}</strong><br>${escapeHtml(station.address)}<br>${money(station.price)} · ${distance(station.distance_km)}<br>기준 ${escapeHtml(time(station.trade_date, station.trade_time))}`);
      markers.set(station.id, marker);
    });
    const brandCodes = [...new Set(stations.map(station => station.brand_code || 'ETC'))];
    const allBrands = new Set(brandCodes);
    const brandOptions = document.querySelector('#brand-options');
    const allCheckbox = document.querySelector('#brand-all');
    const rows = document.querySelector('#station-rows');
    const filterSummary = document.querySelector('#filter-summary');
    brandOptions.innerHTML = brandCodes.map(code => `<label><input type="checkbox" value="${escapeHtml(code)}" checked> ${escapeHtml(brandNames[code] || code)}</label>`).join('');

    function renderFiltered(selectedBrands) {
      const filtered = stations.filter(station => selectedBrands.has(station.brand_code || 'ETC'));
      markers.forEach((marker, id) => {
        const station = stations.find(item => item.id === id);
        if (station && selectedBrands.has(station.brand_code || 'ETC')) marker.addTo(map);
        else map.removeLayer(marker);
      });
      rows.innerHTML = filtered.map((station, index) => `<tr data-id="${escapeHtml(station.id)}"><td>${index + 1}</td><td>${escapeHtml(station.name)}</td><td>${distance(station.distance_km)}</td><td class="price">${money(station.price)}</td><td>${escapeHtml(time(station.trade_date, station.trade_time))}</td></tr>`).join('');
      rows.querySelectorAll('tr').forEach(row => row.addEventListener('click', () => { const marker = markers.get(row.dataset.id); if (marker) { map.setView(marker.getLatLng(), 15); marker.openPopup(); } }));
      filterSummary.textContent = `${filtered.length}/${stations.length}개`;
    }

    function selectedBrands() {
      return new Set([...brandOptions.querySelectorAll('input:checked')].map(input => input.value));
    }

    allCheckbox.addEventListener('change', () => {
      brandOptions.querySelectorAll('input').forEach(input => { input.checked = allCheckbox.checked; });
      renderFiltered(allCheckbox.checked ? allBrands : new Set());
    });
    brandOptions.addEventListener('change', event => {
      if (!event.target.matches('input')) return;
      const checked = brandOptions.querySelectorAll('input:checked');
      if (!checked.length) { event.target.checked = true; return; }
      allCheckbox.checked = checked.length === brandCodes.length;
      renderFiltered(selectedBrands());
    });
    renderFiltered(allBrands);
    document.querySelector('#summary').textContent = `${data.fuel.name} · 의정부시 전체 범위 · ${stations.length}개 주유소`;
    document.querySelector('#updated').textContent = `조회 ${data.metadata.fetched_at || data.generated_at}`;
    document.querySelector('#status').textContent = `데이터 생성 ${data.generated_at} · 출처 ${data.source}`;
  }).catch(error => { document.querySelector('#summary').textContent = '데이터를 표시할 수 없습니다.'; document.querySelector('#status').textContent = error.message; });
})();
