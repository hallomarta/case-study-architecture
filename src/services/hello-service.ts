import { injectable } from "inversify";

@injectable()
export class HelloService {
    sayHello(): string {
        return "Hello from injected HelloService";
    }
}
