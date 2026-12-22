# conduit

The RealWorld "Conduit" application: the REST API of `specs/api/` and a server-rendered frontend, on PostgreSQL,
built with Putnami.

```bash
putnami install                      # install the toolchain and the dependencies
putnami serve conduit                # run the application with its database
putnami lint,test,build --all        # check it
```

`AGENTS.md` describes the layout and the suites.
