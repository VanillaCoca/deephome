import { handleSignup } from "./signup.ts";

Deno.serve((request: Request) => handleSignup(request, Deno.env.get));
