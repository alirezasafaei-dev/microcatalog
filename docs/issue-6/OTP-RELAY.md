# Private SMS delivery

The API stays in its loopback-only network namespace. With `SMS_PROVIDER=kavenegar-relay` and `MC_ISOLATED=true`, it sends requests over a filesystem Unix socket to a dedicated socket-activated process. That process accepts only the configured owner number and makes one HTTPS VerifyLookup call. The API does not receive the provider key.

The relay requires the template name, owner number and a provider key in a root-readable service environment file outside the checkout. Enable message delivery only after the approved template and the owner's test authorization are confirmed. An owner-controlled number must already belong to an active pilot member. The request endpoint does not provision members.

Keep inbound traffic on the existing private tunnel. Allow the relay outbound TCP 443 only to verified API addresses and keep DNS resolution separate from the relay. Use the canonical provider hostname for TLS certificate verification. A change in provider addresses should fail closed until the address list has been verified and refreshed. Never enable HTTP tracing, dump the service environment or print relay request payloads.

For rollback, disable the relay socket, remove its bind mount and provider setting from the private API service, and return to the previous verified private release. Keep the pilot database and uploads intact. Do not alter shared firewall, DNS, reverse proxy, payments or neighboring services.
