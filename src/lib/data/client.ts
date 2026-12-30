import { memoryClient } from "./memory";
import type { DataClient } from "./contract";

export const dataClient: DataClient = memoryClient;
