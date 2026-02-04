// controllers/hello-controller.ts
import {Request, Response} from "express";
import {inject} from "inversify";
import {
    controller,
    httpGet,
    request,
    response,
} from "inversify-express-utils";

import {BaseController} from "../lib/base-controller";
import {TYPES} from "../lib/types";
import {HelloService} from "../services/hello-service";


@controller("/hello")
export class HelloController extends BaseController {
    constructor(
        @inject(TYPES.HelloService) private helloService: HelloService,
    ) {
        super();
    }

    @httpGet("/")
    async hello(@request() req: Request, @response() res: Response) {
        const message = this.helloService.sayHello();
        return res.status(200).json({message});
    }
}
