type WaitingJob = { start: () => void, cancel: () => void };
const waiting: WaitingJob[] = [];
let running = false;
const maxWaiting = 32;

function next() {
    if (running || !waiting.length) return;
    running = true;
    waiting.shift()!.start();
}

export function queueLLM<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
    if (signal.aborted) return Promise.reject(new Error("Cancelled"));
    if (running && waiting.length >= maxWaiting) return Promise.reject(new Error("Translation queue is full"));
    return new Promise((resolve, reject) => {
        const job: WaitingJob = {
            cancel() {
                const index = waiting.indexOf(job);
                if (index !== -1) waiting.splice(index, 1);
                reject(new Error("Cancelled"));
            },
            start() {
                signal.removeEventListener("abort", job.cancel);
                Promise.resolve().then(work).then(resolve, reject).finally(() => {
                    running = false;
                    next();
                });
            }
        };
        signal.addEventListener("abort", job.cancel, { once: true });
        waiting.push(job);
        next();
    });
}
