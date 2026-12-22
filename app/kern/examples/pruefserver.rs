//! Only for test/kern.test.js: makes the core reachable over HTTP on this computer, so its answers can
//! be compared with those of server.js. Not part of the app.
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let k = kern::Kern::open(std::path::Path::new(&a[1]), &a[2]).unwrap_or_else(|e| panic!("{}", e.1));
    let s = tiny_http::Server::http("127.0.0.1:0").unwrap();
    println!("{}", s.server_addr().to_ip().unwrap().port());
    for mut r in s.incoming_requests() {
        let mut b = vec![]; r.as_reader().read_to_end(&mut b).unwrap();
        let kind = r.headers().iter().find(|h| h.field.equiv("content-type")).map(|h| h.value.to_string()).unwrap_or_default();
        let x = k.handle(r.method().as_str(), r.url(), &kind, &b);
        let _ = r.respond(tiny_http::Response::from_data(x.body).with_status_code(x.status).with_header(format!("Content-Type: {}", x.kind).parse::<tiny_http::Header>().unwrap()));
    }
}
