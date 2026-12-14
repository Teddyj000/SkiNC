import { snowPlace } from '../../assets/snow-places.js';
import { POINT_URL, pointParams, pointResponse } from '../../assets/point-data.js';
import { json, cached, upstream } from '../snow-common.js';
export async function onRequestGet(context) {
  const place = snowPlace(new URL(context.request.url).searchParams.get('place'));
  if (!place) return json({ error: 'Unknown location' }, 400);
  const hour = Math.floor(Date.now() / 3600000);
  return cached(context, 'point-v1-' + place.id + '-' + hour, 600, async () => {
    const data = await upstream(POINT_URL, pointParams(place));
    return pointResponse(place, data);
  });
}
