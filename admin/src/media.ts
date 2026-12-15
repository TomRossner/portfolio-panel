import { SITE_URL } from './components/Layout';

/**
 * Where to load a project's cover / demo video from. Uploads live on the content API
 * (same origin as the dashboard). Other paths, like /projects/strimz/cover.jpg, are
 * files of the portfolio site itself.
 */
export const mediaSrc = (url: string) => (!url || url.startsWith('/uploads/') || /^https?:\/\//i.test(url) ? url : SITE_URL + url);
