/** True in dev and test builds, false in the build players get. */
declare const __TEST__: boolean;
interface Window { __game?: import('./core/shell').TestHandle }
