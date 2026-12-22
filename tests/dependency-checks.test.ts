import { afterEach, expect, test } from "bun:test";
import { ZkaoClient } from "../packages/sdk/src/index";

const servers: ReturnType<typeof Bun.serve>[] = [];
afterEach(() => {
  for (const server of servers.splice(0)) {
    server.stop(true);
  }
});

function client(answers: { status: string; id: string | null }[]) {
  const calls: string[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      calls.push(request.method);
      return Response.json({ check: answers[Math.min(calls.length, answers.length) - 1] });
    },
  });
  servers.push(server);
  return {
    calls,
    zkao: new ZkaoClient({
      token: "test",
      projectId: "project",
      baseUrl: `http://localhost:${server.port}`,
    }),
  };
}
const body = { repositoryId: "repo", base: "a".repeat(40), head: "b".repeat(40) };

test("waits for a pending check and returns its answer", async () => {
  const { calls, zkao } = client([
    { id: "check", status: "PENDING" },
    { id: "check", status: "COMPLETED" },
  ]);
  expect((await zkao.checkDependencies(body)).status).toBe("COMPLETED");
  expect(calls).toEqual(["POST", "GET"]);
}, 10_000);

test("does not poll when zkao is not ready, and gives up at the deadline", async () => {
  const notReady = client([{ id: null, status: "COMPLETED" }]);
  expect((await notReady.zkao.checkDependencies(body)).id).toBeNull();
  expect(notReady.calls).toEqual(["POST"]);
  const stuck = client([{ id: "check", status: "PENDING" }]);
  await expect(
    stuck.zkao.checkDependencies(body, { timeoutMs: 1000 })
  ).rejects.toThrow("Timed out");
});
