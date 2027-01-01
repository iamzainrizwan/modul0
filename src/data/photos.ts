// the stuff-i-saw photos. the list (a content hash, month and size each: no
// file names or dates) is in the repo; the images are in an r2 bucket behind
// the api worker (api/src/photos.js), or the test site's own worker.
import list from './photos.json';
import { api } from './api';

export type Photo = { id: string; month: string; w: number; h: number };
export const photos: Photo[] = list;

const root: string = import.meta.env.PUBLIC_PHOTOS ?? (api ? `${api}/photos` : '/photos');
export const thumb = (p: Photo) => `${root}/thumb/${p.id}.webp`;
export const full = (p: Photo) => `${root}/web/${p.id}.webp`;

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
export const month = (p: Photo) => `${MONTHS[+p.month.slice(5) - 1]} ${p.month.slice(0, 4)}`;
