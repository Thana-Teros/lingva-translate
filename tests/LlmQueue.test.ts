import { queueLLM } from "../utils/llmQueue";

it("serializes concurrent requests and removes a cancelled waiting request", async () => {
    const controller = new AbortController();
    const cancelled = new AbortController();
    const calls: number[] = [];
    let release!: () => void;
    const first = queueLLM(controller.signal, () => new Promise<number>(resolve => {
        calls.push(1);
        release = () => resolve(1);
    }));
    await Promise.resolve();
    const skipped = queueLLM(cancelled.signal, async () => { calls.push(2); return 2; });
    const third = queueLLM(controller.signal, async () => { calls.push(3); return 3; });
    cancelled.abort();
    await expect(skipped).rejects.toThrow("Cancelled");
    expect(calls).toEqual([1]);
    release();
    await expect(first).resolves.toBe(1);
    await expect(third).resolves.toBe(3);
    expect(calls).toEqual([1, 3]);
});
