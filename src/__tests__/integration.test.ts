import http from 'node:http';
import { ApolloServer, type ApolloServerOptions, type BaseContext } from '@apollo/server';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import type { CreateServerForIntegrationTestsOptions } from '@apollo/server-integration-testsuite';
import { defineIntegrationTestSuite } from '@apollo/server-integration-testsuite';
import cors from '@koa/cors';
import Koa from 'koa';
import * as vitest from 'vitest';
import { koaMiddleware } from '../index.js';
import { urlForHttpServer } from './utils.js';

defineIntegrationTestSuite(
  vitest,
  async (
    serverOptions: ApolloServerOptions<BaseContext>,
    testOptions?: CreateServerForIntegrationTestsOptions,
  ) => {
    const app = new Koa();
    // disable logs to console.error
    app.silent = true;

    const httpServer = http.createServer(app.callback());
    const server = new ApolloServer({
      ...serverOptions,
      plugins: [
        ...(serverOptions.plugins ?? []),
        ApolloServerPluginDrainHttpServer({
          httpServer,
        }),
      ],
    });

    await server.start();
    app.use(cors());
    app.use(
      koaMiddleware(server, {
        context: testOptions?.context,
      }),
    );
    await new Promise<void>((resolve) => {
      // Explicit IPv4 loopback: on macOS a wildcard bind can collide with
      // another process on the same ephemeral port, making tests flaky.
      httpServer.listen({ port: 0, host: '127.0.0.1' }, resolve);
    });
    return { server, url: urlForHttpServer(httpServer) };
  },
);
