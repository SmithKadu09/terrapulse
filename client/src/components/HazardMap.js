'use client';

import { MapContainer, TileLayer, GeoJSON } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { NO_DATA } from '@/lib/bands';

export default function HazardMap({ geojson, values, colorOf, tooltipOf }) {
  const style = (feature) => {
    const row = values[feature.properties.id];
    return {
      fillColor: row ? colorOf(row) : NO_DATA,
      fillOpacity: 0.8,
      color: '#334155',
      weight: 1,
    };
  };

  const onEachFeature = (feature, layer) => {
    const row = values[feature.properties.id];
    layer.bindTooltip(tooltipOf(row, feature.properties.name), { sticky: true });
    layer.on({
      mouseover: (e) => e.target.setStyle({ weight: 3, color: '#0f172a' }),
      mouseout: (e) => e.target.setStyle({ weight: 1, color: '#334155' }),
    });
  };

  return (
        <MapContainer
      center={[26.3, 92.8]}
      zoom={7}
      scrollWheelZoom
      style={{ height: 560, width: '100%', borderRadius: 12 }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <GeoJSON data={geojson} style={style} onEachFeature={onEachFeature} />
    </MapContainer>
  );
}